"use client";

import { useState, useEffect, useCallback } from 'react';
import { Chatbot, ThemeConfig } from '@/types';
import { defaultGuardrails, defaultTheme } from '@/lib/constants';
import useToast from './useToast';
import axios from 'axios';

const formSchema: Partial<Chatbot> = {
    id: "",
    name: "",
    description: "",
    role: "",
    systemPrompt: "You are a helpful AI assistant. Answer questions accurately and helpfully.",
    tone: "professional",
    enableMemory: true,
    saveTranscripts: true,
    guardrails: defaultGuardrails,
    knowledge: [],
    configuration: defaultTheme,
    provider: "groq",
    model: "openai/gpt-oss-20b",
    apiKey: "",
    hasApiKey: false,
    apiKeyPreview: null,
}

/* Pull the server's error message out of an axios error. */
export function apiError(err: unknown, fallback: string): string {
    if (axios.isAxiosError(err)) {
        const data = err.response?.data;
        if (typeof data === "string" && data) return data;
        if (data?.error && typeof data.error === "string" && !/^[A-Z_]+$/.test(data.error)) return data.error;
        if (data?.message) return data.message;
    }
    return fallback;
}

export default function useChatbot(workspaceId: string = "") {

    const [chatbots, setChatbots] = useState<Chatbot[]>([]);
    const [isChatbotsLoading, setChatbotsLoading] = useState<boolean>(false);
    const [isSaving, setSaving] = useState<boolean>(false);
    const [formData, setFormData] = useState<Partial<Chatbot>>(structuredClone(formSchema));
    const { showToast } = useToast();

    const getAllChatbots = useCallback(async () => {

        try {
            setChatbotsLoading(true);
            const resp = await axios.get<Chatbot[]>(`/api/chatbots`);
            setChatbots(resp.data);
        } catch (err) {
            console.error("Unable to fetch chatbots: ", err);
            showToast(apiError(err, "Unable to load chatbots"), "error");
        } finally {
            setChatbotsLoading(false);
        }

    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        // Fetch once the workspace is known; the loader sets its own loading flag.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (workspaceId) getAllChatbots();
    }, [workspaceId, getAllChatbots]);

    const addChatbot = async (chatbot: Partial<Chatbot>): Promise<Chatbot | null> => {

        try {
            setSaving(true);
            const resp = await axios.post<Chatbot>(`/api/chatbots`, chatbot);
            setChatbots(prev => [resp.data, ...prev]);
            return resp.data;
        } catch (err) {
            console.error("Unable to create chatbot: ", err);
            showToast(apiError(err, "Unable to create chatbot"), "error");
            return null;
        } finally {
            setSaving(false);
        }

    };

    const updateChatbot = async (id: string, updates: Partial<Chatbot>, selectedGuardrailIds: string[], selectedKnowledgeIds: Set<string>): Promise<Chatbot | null> => {

        try {
            setSaving(true);
            const payload = {
                ...updates,
                guardrailIds: selectedGuardrailIds || [],
                knowledgeIds: Array.from(selectedKnowledgeIds),
            };
            const resp = await axios.put<Chatbot>(`/api/chatbots/${id}`, payload);
            setChatbots(prev => prev.map(bot => (bot.id === id ? { ...bot, ...resp.data } : bot)));
            return resp.data;
        } catch (err) {
            console.error("Unable to update chatbot: ", err);
            showToast(apiError(err, "Unable to save changes"), "error");
            return null;
        } finally {
            setSaving(false);
        }

    };

    const deleteChatbot = async (id: string) => {

        const previous = chatbots;
        // Optimistic: remove now, restore if the request fails.
        setChatbots(prev => prev.filter(bot => bot.id !== id));

        try {
            await axios.delete(`/api/chatbots/${id}`);
            showToast("Chatbot deleted", "success");
        } catch (err) {
            console.error("Unable to delete chatbot: ", err);
            setChatbots(previous);
            showToast(apiError(err, "Unable to delete chatbot"), "error");
        }

    };

    const getChatbot = (id: string) => chatbots.find(bot => bot.id === id);

    const fetchBot = async (id: string, cb: (data: Chatbot) => void) => {

        try {
            setChatbotsLoading(true);
            const res = await axios.get<Chatbot>(`/api/chatbots/${id}`);
            const data = res.data;
            setFormData({ ...data, apiKey: "" });
            cb(data);
        } catch (e) {
            console.error(e);
            showToast(apiError(e, "Failed to load chatbot"), "error");
        } finally {
            setChatbotsLoading(false);
        }

    }

    const handleSaveAdd = async ({ selectedGuardrailIds, selectedKnowledgeIds }: { selectedGuardrailIds: string[], selectedKnowledgeIds: Set<string> }) => {

        if (!formData.name?.trim()) { showToast('Please provide a name', 'error'); return null; }

        const created = await addChatbot({
            name: formData.name,
            description: formData.description || '',
            role: formData.role || 'Assistant',
            systemPrompt: formData.systemPrompt || '',
            tone: formData.tone || 'professional',
            enableMemory: formData.enableMemory ?? true,
            saveTranscripts: formData.saveTranscripts ?? true,
            guardrailIds: selectedGuardrailIds || [],
            configuration: formData.configuration as ThemeConfig,
            provider: formData.provider,
            model: formData.model,
            apiKey: formData.apiKey,
            knowledgeIds: Array.from(selectedKnowledgeIds),
        });

        if (created) showToast('Chatbot created successfully!', 'success');
        return created;

    };

    const handleSaveUpdate = async ({ id, selectedGuardrailIds, selectedKnowledgeIds }: { id: string, selectedGuardrailIds: string[], selectedKnowledgeIds: Set<string> }) => {

        const { name, description, role, systemPrompt, tone, enableMemory, saveTranscripts, configuration, provider, model, apiKey } = formData;

        const updated = await updateChatbot(id, { name, description, role, systemPrompt, tone, enableMemory, saveTranscripts, configuration, provider, model, apiKey }, selectedGuardrailIds, selectedKnowledgeIds);

        if (updated) {
            showToast('Changes saved successfully!', 'success');
            setFormData(prev => ({ ...prev, apiKey: "", hasApiKey: updated.hasApiKey, apiKeyPreview: updated.apiKeyPreview }));
        }
        return updated;

    }

    const resetForm = () => {
        setFormData(structuredClone(formSchema))
    }

    return {
        chatbots,
        getAllChatbots,
        addChatbot,
        fetchBot,
        resetForm,
        updateChatbot,
        deleteChatbot,
        getChatbot,
        handleSaveAdd,
        handleSaveUpdate,
        isChatbotsLoading,
        isSaving,
        formData,
        setFormData,
    };

}
