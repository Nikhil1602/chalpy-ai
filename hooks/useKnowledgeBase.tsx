"use client";

import { MAX_FILE_SIZE } from '@/lib/constants';
import { KnowledgeFile } from '@/types';
import { useRef, useState, useEffect, useCallback } from 'react'
import { File, FileSpreadsheet, FileText } from 'lucide-react';
import useToast from '@/hooks/useToast';
import { apiError } from './useChatbot';
import axios from 'axios';

const ACCEPTED_EXTENSIONS = ['pdf', 'txt', 'docx', 'csv', 'md'];
const POLL_MS = 3000;

const useKnowledgeBase = (workspaceId: string = "") => {

    const [knowledgeFiles, setKnowledgeFiles] = useState<KnowledgeFile[]>([]);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [selectedKnowledgeIds, setSelectedKnowledgeIds] = useState<Set<string>>(new Set());
    const [isFilesLoading, setFilesLoading] = useState<boolean>(false);
    const [isUploading, setUploading] = useState<boolean>(false);
    const [isDeleting, setDeleting] = useState<boolean>(false);
    const [uploadProgress, setUploadProgress] = useState<number>(0);
    const [retryingIds, setRetryingIds] = useState<Set<string>>(new Set());
    const inputRef = useRef<HTMLInputElement | null>(null);
    const { showToast } = useToast();

    /* silent = background refresh (polling) without skeletons or error toasts */
    const loadFiles = useCallback(async (silent = false) => {

        try {
            if (!silent) setFilesLoading(true);
            const resp = await axios.get(`/api/knowledge/files`);
            if (resp.data.success) setKnowledgeFiles(resp.data.files);
        } catch (error) {
            console.error("Failed to load files", error);
            if (!silent) showToast(apiError(error, "Unable to load knowledge base"), "error");
        } finally {
            if (!silent) setFilesLoading(false);
        }

    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        // Fetch once the workspace is known; the loader sets its own loading flag.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (workspaceId) loadFiles();
    }, [workspaceId, loadFiles]);

    // Keep refreshing while any file is still being indexed.
    const hasProcessing = knowledgeFiles.some(f => f.status === 'processing');

    useEffect(() => {
        if (!hasProcessing) return;
        const timer = setInterval(() => loadFiles(true), POLL_MS);
        return () => clearInterval(timer);
    }, [hasProcessing, loadFiles]);

    const getSelectiveFiles = async (ids: string[]): Promise<KnowledgeFile[]> => {

        try {
            const resp = await axios.post(`/api/knowledge/files`, { knowledgeIds: ids });
            return resp.data.success ? resp.data.files : [];
        } catch (error) {
            console.error("Failed to load files", error);
            return [];
        }

    };

    const uploadFiles = async (files: File[]): Promise<KnowledgeFile[]> => {

        try {

            const formData = new FormData();
            files.forEach((file) => formData.append("files", file));

            setUploading(true);
            setUploadProgress(0);

            const resp = await axios.post("/api/upload", formData, {
                onUploadProgress: (e) => setUploadProgress(Math.round((e.loaded * 100) / (e.total || 1))),
            });

            setKnowledgeFiles(prev => [...resp.data.files, ...prev]);
            showToast(`${files.length} file${files.length > 1 ? 's' : ''} uploaded — indexing in progress`, "success");
            return resp.data.files as KnowledgeFile[];

        } catch (error) {

            console.error("Upload error:", error);
            showToast(apiError(error, "File upload failed"), "error");
            return [];

        } finally {

            setUploading(false);
            setUploadProgress(0);
            loadFiles(true);

        }

    };

    /* Validates, uploads, and resolves to the files that were stored (so callers can select them). */
    const handleFiles = async (fileList: FileList | null): Promise<KnowledgeFile[]> => {

        if (!fileList || isUploading) return [];
        const accepted: File[] = [];
        const errors: string[] = [];

        Array.from(fileList).forEach((f) => {

            const ext = f.name.split('.').pop()?.toLowerCase() ?? '';

            if (!ACCEPTED_EXTENSIONS.includes(ext)) {
                errors.push(`${f.name}: unsupported type`);
            } else if (f.size > MAX_FILE_SIZE) {
                errors.push(`${f.name} exceeds 10MB`);
            } else if (knowledgeFiles.some((ef) => ef.name === f.name && ef.size === f.size)) {
                errors.push(`${f.name} is already uploaded`);
            } else {
                accepted.push(f);
            }

        });

        if (errors.length) showToast(errors.join(' · '), "error");
        return accepted.length ? uploadFiles(accepted) : [];

    };

    const deleteFiles = async (ids: string[]) => {

        if (!ids.length) return;
        const previous = knowledgeFiles;

        try {
            setDeleting(true);
            // Optimistic: hide immediately, roll back on failure.
            setKnowledgeFiles(prev => prev.filter(f => !ids.includes(f.id)));
            await axios.post("/api/upload/delete", { fileIds: ids });
            setSelectedIds(prev => { const n = new Set(prev); ids.forEach(id => n.delete(id)); return n; });
            showToast(ids.length === 1 ? "File deleted" : `${ids.length} files deleted`, "success");
        } catch (error) {
            console.error("Delete error:", error);
            setKnowledgeFiles(previous);
            showToast(apiError(error, "File deletion failed"), "error");
        } finally {
            setDeleting(false);
        }

    };

    const removeFile = (id: string) => deleteFiles([id]);

    const removeSelectedFile = () => deleteFiles(knowledgeFiles.filter((f) => selectedIds.has(f.id)).map(f => f.id));

    const retryFile = async (id: string) => {

        setRetryingIds(prev => new Set(prev).add(id));
        setKnowledgeFiles(prev => prev.map(f => (f.id === id ? { ...f, status: 'processing' } : f)));

        try {
            const resp = await axios.post('/api/index-document', { fileId: id });
            showToast(`Indexed (${resp.data.chunks} sections)`, "success");
        } catch (error) {
            showToast(apiError(error, "Indexing failed again. Check that the file contains readable text."), "error");
        } finally {
            setRetryingIds(prev => { const n = new Set(prev); n.delete(id); return n; });
            loadFiles(true);
        }

    };

    const toggleSelectFile = (id: string) => {
        setSelectedIds((prev) => {
            const n = new Set(prev);
            if (n.has(id)) n.delete(id); else n.add(id);
            return n;
        });
    };

    const toggleAllFiles = () => {
        if (selectedIds.size === knowledgeFiles.length) setSelectedIds(new Set());
        else setSelectedIds(new Set(knowledgeFiles.map((f) => f.id)));
    };

    function getFileIcon(type: string) {
        if (type.includes('pdf')) return <FileText className="w-5 h-5 text-red-500 shrink-0" />;
        if (type.includes('csv')) return <FileSpreadsheet className="w-5 h-5 text-green-500 shrink-0" />;
        if (type.includes('word') || type.includes('document')) return <FileText className="w-5 h-5 text-blue-500 shrink-0" />;
        return <File className="w-5 h-5 text-gray-400 shrink-0" />;
    }

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        return handleFiles(e.dataTransfer.files);
    };

    const toggleSelectKnowledgeFile = (id: string) => {
        setSelectedKnowledgeIds((prev) => {
            const n = new Set(prev);
            if (n.has(id)) n.delete(id); else n.add(id);
            return n;
        });
    };

    return {
        knowledgeFiles, inputRef, selectedIds, uploadProgress, getSelectiveFiles, loadFiles,
        isFilesLoading, isUploading, isDeleting, retryingIds, retryFile,
        // kept for older callers
        showLoader: isFilesLoading,
        selectedKnowledgeIds, toggleSelectKnowledgeFile, getFileIcon, handleFiles, handleDrop,
        removeFile, removeSelectedFile, toggleAllFiles, toggleSelectFile,
    }

}

export default useKnowledgeBase
