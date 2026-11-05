"use client";

import { GuardrailRule } from '@/types';
import { useCallback, useEffect, useState } from 'react'
import axios from 'axios';
import useToast from './useToast';
import { apiError } from './useChatbot';

const useGuardrails = (workspaceId: string = "") => {

    const [isGuardrailLoading, setGuardrailLoading] = useState<boolean>(false);
    const [isGuardrailSaving, setGuardrailSaving] = useState<boolean>(false);
    const [guardrails, setGuardrails] = useState<GuardrailRule[]>([]);
    const { showToast } = useToast();

    const getAllGuardrails = useCallback(async () => {

        try {
            setGuardrailLoading(true);
            const resp = await axios.get(`/api/guardrails`);
            setGuardrails(Array.isArray(resp.data) ? resp.data : []);
        } catch (err) {
            console.error("Unable to fetch guardrails: ", err);
            showToast(apiError(err, "Unable to load guardrails"), "error");
        } finally {
            setGuardrailLoading(false);
        }

    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        // Fetch once the workspace is known; the loader sets its own loading flag.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (workspaceId) getAllGuardrails();
    }, [workspaceId, getAllGuardrails]);

    /* Each mutation resolves to true on success so the UI can close dialogs only when it worked. */

    const addGuardrail = async (rule: Omit<GuardrailRule, 'id' | 'enabled'>): Promise<GuardrailRule | null> => {

        try {
            setGuardrailSaving(true);
            const resp = await axios.post(`/api/guardrails`, { name: rule.name, description: rule.description });
            setGuardrails(prev => [resp.data, ...prev]);
            showToast("Guardrail created", "success");
            return resp.data as GuardrailRule;
        } catch (err) {
            console.error(err);
            showToast(apiError(err, "Unable to create guardrail"), "error");
            return null;
        } finally {
            setGuardrailSaving(false);
        }

    };

    const updateGuardrail = async (id: string, updates: Partial<GuardrailRule>) => {

        try {
            setGuardrailSaving(true);
            const resp = await axios.put(`/api/guardrails/${id}`, updates);
            setGuardrails(prev => prev.map(r => (r.id === id ? { ...r, ...resp.data } : r)));
            showToast("Guardrail updated", "success");
            return true;
        } catch (err) {
            console.error("Unable to update guardrail: ", err);
            showToast(apiError(err, "Unable to update guardrail"), "error");
            return false;
        } finally {
            setGuardrailSaving(false);
        }

    };

    const deleteGuardrail = async (id: string) => {

        const previous = guardrails;
        setGuardrails(prev => prev.filter(r => r.id !== id));

        try {
            await axios.delete(`/api/guardrails/${id}`);
            showToast("Guardrail deleted", "success");
            return true;
        } catch (err) {
            console.error("Unable to delete guardrail: ", err);
            setGuardrails(previous);
            showToast(apiError(err, "Unable to delete guardrail"), "error");
            return false;
        }

    };

    return { isGuardrailLoading, isGuardrailSaving, guardrails, getAllGuardrails, addGuardrail, updateGuardrail, deleteGuardrail }

}

export default useGuardrails
