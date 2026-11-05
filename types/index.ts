import { ALLOWED_TONES } from "@/lib/constants";
import { LucideIcon } from "lucide-react";
import { StaticImageData } from "next/image";
import { ChangeEvent, Dispatch, ReactNode, Ref, RefObject, SetStateAction } from "react";

export type StorageType = 'local' | 'session';

export type ChatbotPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export type FontFamily = 'Inter' | 'Poppins' | 'Roboto' | 'Open Sans' | 'Lato';

export type LauncherIcon = 'message' | 'bot' | 'sparkles' | 'headphones' | 'help';

export interface LauncherConfig {
    backgroundColor: string;
    borderRadius: number;
    padding: number;
    icon: LauncherIcon;
    logoUrl: string;
    size: number;
};

export type statusType = 'draft' | 'active' | 'paused';

export interface ThemeConfig {
    backgroundColor: string;
    gradient: string;
    gradientFrom: string;
    gradientTo: string;
    textColor: string;
    status: statusType;
    borderRadius: number;
    fontFamily: FontFamily;
    logoUrl: string;
    position: ChatbotPosition;
    accentColor: string;
    headerColor: string;
    launcher: LauncherConfig;
};

export type AIProvider = 'chatgpt' | 'claude' | 'meta' | 'groq' | 'mistral' | 'gemini' | 'deepseek';

export interface AIModelConfig {
    provider: AIProvider;
    apiKey: string;
    model: string;
};

export type TextModel = {
    value: string
    label: string
};

export type AIPlatform = {
    id: AIProvider
    name: string
    provider: string
    description: string
    iconSrc: StaticImageData
    models: TextModel[]
};

export interface Chatbot {
    id: string;
    name: string;
    description: string;
    avatar?: string;
    systemPrompt: string;
    tone: 'professional' | 'friendly' | 'casual' | 'formal';
    role: string;
    enableMemory: boolean;
    guardrails: any[];
    guardrailIds?: string[];
    knowledge: any[];
    workspaceId: string;
    configuration: ThemeConfig;
    apiKey: string;
    /** true when an encrypted key is stored server-side (the key itself is never sent to the browser) */
    hasApiKey?: boolean;
    /** e.g. "••••abcd" */
    apiKeyPreview?: string | null;
    model: string;
    provider: AIProvider;
    knowledgeIds: string[];
};

export interface GuardrailRule {
    id: string;
    name: string;
    description: string;
    enabled: boolean;
};

export interface KnowledgeSource {
    id: string;
    name: string;
    type: 'pdf' | 'text' | 'url';
    content: string;
    chunks: number;
    status: 'processing' | 'ready' | 'error';
    createdAt: Date;
    chatbotId: string;
};

export interface Message {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: Date;
    metadata?: {
        sources?: string[];
        tokensUsed?: number;
    };
};

export interface Conversation {
    id: string;
    chatbotId: string;
    messages: Message[];
    createdAt: Date;
    updatedAt: Date;
};

export interface DeploymentConfig {
    chatbotId: string;
    embedScript: string;
    publicEndpoint: string;
    token: string;
    customization: WidgetCustomization;
};

export interface WidgetCustomization {
    primaryColor: string;
    position: 'bottom-right' | 'bottom-left';
    welcomeMessage: string;
    placeholderText: string;
    showBranding: boolean;
};

export interface Workspace {
    id: string;
    name: string;
    slug?: string;
    ownerId?: string;
    members?: WorkspaceMember[];
    plan?: 'free' | 'pro' | 'enterprise';
    createdAt?: Date;
};

export interface WorkspaceMember {
    id: string;
    userId: string;
    email: string;
    name: string;
    role: 'owner' | 'admin' | 'member';
    avatar?: string;
};

export interface User {
    email: string;
    name: string;
    password: string;
    avatar?: string;
};

export interface AuthState {
    hasSignUp: boolean;
    isVerificationSend: boolean;
    isVerificationResend: boolean;
    isLoading: boolean;
};

export interface AuthContextType {
    user: User;
    authState: AuthState;
    handleAuthState: (name: "isLoading" | "hasSignUp" | "isVerificationSend" | "isVerificationResend", value: boolean) => void;
    isAuthenticated: boolean;
    login: () => Promise<void>;
    logout: () => void;
    signup: () => Promise<void>;
    forgotPassword: () => Promise<void>;
    resendVerification: () => Promise<void>;
    handleAuthChange: (e: ChangeEvent<HTMLInputElement>) => void;
};

export interface ChatbotCardProps {
    deleteChatbot: (id: string) => Promise<void> | void;
    chatbot: Chatbot;
    index: number;
    /** messages answered in the last 7 days, when known */
    messages7d?: number;
}

export interface DashboardStats {
    totals: { chatbots: number; activeChatbots: number; files: number; readyFiles: number; guardrails: number };
    usage: {
        available: boolean;
        messages: number;
        conversations: number;
        tokens: number;
        prevMessages: number;
        prevConversations: number;
        daily: { date: string; messages: number; conversations: number }[];
        perBot: Record<string, number>;
    };
}

export interface ChatPreviewProps {
    theme: ThemeConfig;
    botName: string;
}

export interface Step {
    id: string;
    label: string;
    icon: React.ReactNode;
}

export interface StepIndicatorProps {
    steps: Step[];
    currentStep: number;
    completedSteps: Set<number>;
    onStepClick: (index: number) => void;
}

export interface SystemPromptStepProps {
    systemPrompt: string;
    onChange: (prompt: string) => void;
}

export interface ThemeCustomizerProps {
    theme: ThemeConfig;
    onChange: (theme: ThemeConfig) => void;
    botName: string;
}

export interface AIModelStepProps {
    formData: Partial<Chatbot>;
    setFormData: Dispatch<SetStateAction<Partial<Chatbot>>>;
}

export interface AnimatedSectionProps {
    children: ReactNode;
    className?: string;
    delay?: number;
}

export interface PageHeaderProps {
    title: string;
    description?: string;
    children?: React.ReactNode;
    className?: string;
    back?: boolean;
}

export interface ChatInterfaceProps {
    messages: Message[];
    chatbot: Chatbot;
    isLoading: boolean;
    selectedIds: string[];
    onSendMessage: (message: string) => void;
    placeholder?: string;
    showSources?: boolean;
}

export interface UseChatbotOptions {
    chatbotId: string;
}

export interface MetricChartProps {
    title: string;
    data: Array<{ date: string; value: number }>;
    type?: 'area' | 'bar';
    color?: string;
    /** shown instead of an empty chart when every value is 0 */
    emptyText?: string;
    loading?: boolean;
}

export interface StatCardProps {
    title: string;
    value: string | number;
    change?: string;
    changeType?: 'positive' | 'negative' | 'neutral';
    icon: LucideIcon;
    index?: number;
}

export interface GuardrailHookTypes {
    isGuardrailLoading: boolean;
    isGuardrailSaving: boolean;
    guardrails: [] | GuardrailRule[];
    getAllGuardrails: () => Promise<void>;
    addGuardrail: (rule: Omit<GuardrailRule, "id" | "enabled">) => Promise<boolean>;
    updateGuardrail: (id: string, updates: Partial<GuardrailRule>) => Promise<boolean>;
    deleteGuardrail: (id: string) => Promise<boolean>;
}

export interface ChatbotHookTypes {
    chatbots: Chatbot[];
    getAllChatbots: () => Promise<void>;
    addChatbot: (chatbot: Chatbot) => Promise<any>;
    updateChatbot: (id: string, updates: Partial<Chatbot>, selectedGuardrailIds: string[], selectedKnowledgeIds: Set<string>) => Promise<any>;
    deleteChatbot: (id: string) => Promise<void>;
    getChatbot: (id: string) => Chatbot | undefined;
    handleSaveAdd: ({ selectedGuardrailIds, selectedKnowledgeIds }: { selectedGuardrailIds: string[]; selectedKnowledgeIds: Set<string> }) => Promise<Chatbot | null>;
    handleSaveUpdate: ({ id, selectedGuardrailIds, selectedKnowledgeIds }: { id: string; selectedGuardrailIds: string[]; selectedKnowledgeIds: Set<string> }) => Promise<Chatbot | null>;
    isChatbotsLoading: boolean;
    isSaving: boolean;
    formData: Partial<Chatbot>;
    setFormData: Dispatch<SetStateAction<Partial<Chatbot>>>;
}

export interface KnowledgeBaseHookTypes {
    knowledgeFiles: KnowledgeFile[];
    inputRef: RefObject<HTMLInputElement | null>;
    selectedIds: Set<string>;
    uploadProgress: number;
    getSelectiveFiles: (ids: string[]) => Promise<any>;
    showLoader: boolean;
    selectedKnowledgeIds: Set<string>;
    toggleSelectKnowledgeFile: (id: string) => void;
    getFileIcon: (type: string) => any;
    handleFiles: (fileList: FileList | null) => void;
    handleDrop: (e: React.DragEvent) => void;
    removeFile: (id: string) => Promise<void>;
    removeSelectedFile: () => Promise<void>;
    loadFiles: (silent?: boolean) => Promise<void>;
    isFilesLoading: boolean;
    isUploading: boolean;
    isDeleting: boolean;
    retryingIds: Set<string>;
    retryFile: (id: string) => Promise<void>;
    toggleAllFiles: () => void;
    toggleSelectFile: (id: string) => void;
}

export interface WorkspaceContextType {
    currentWorkspace: Workspace | null;
    isWorkspaceLoading: boolean;
    setCurrentWorkspace: Dispatch<SetStateAction<Workspace | null>>;
    isGuardrailLoading: boolean;
    isGuardrailSaving: boolean;
    guardrails: [] | GuardrailRule[];
    getAllGuardrails: () => Promise<void>;
    addGuardrail: (rule: Omit<GuardrailRule, "id" | "enabled">) => Promise<boolean>;
    updateGuardrail: (id: string, updates: Partial<GuardrailRule>) => Promise<boolean>;
    deleteGuardrail: (id: string) => Promise<boolean>;
    chatbots: Chatbot[];
    getAllChatbots: () => Promise<void>;
    addChatbot: (chatbot: Chatbot) => Promise<any>;
    updateChatbot: (id: string, updates: Partial<Chatbot>, selectedGuardrailIds: string[], selectedKnowledgeIds: Set<string>) => Promise<any>;
    deleteChatbot: (id: string) => Promise<void>;
    getChatbot: (id: string) => Chatbot | undefined;
    handleSaveAdd: ({ selectedGuardrailIds, selectedKnowledgeIds }: { selectedGuardrailIds: string[]; selectedKnowledgeIds: Set<string> }) => Promise<Chatbot | null>;
    handleSaveUpdate: ({ id, selectedGuardrailIds, selectedKnowledgeIds }: { id: string; selectedGuardrailIds: string[]; selectedKnowledgeIds: Set<string> }) => Promise<any>;
    isChatbotsLoading: boolean;
    isSaving: boolean;
    formData: Partial<Chatbot>;
    fetchBot: (id: string, cb: (data: any) => void) => Promise<void>;
    resetForm: () => void;
    setFormData: Dispatch<SetStateAction<Partial<Chatbot>>>;
    knowledgeFiles: KnowledgeFile[];
    inputRef: RefObject<HTMLInputElement | null>;
    selectedIds: Set<string>;
    uploadProgress: number;
    getSelectiveFiles: (ids: string[]) => Promise<any>;
    showLoader: boolean;
    selectedKnowledgeIds: Set<string>;
    toggleSelectKnowledgeFile: (id: string) => void;
    getFileIcon: (type: string) => React.JSX.Element;
    handleFiles: (fileList: FileList | null) => void;
    handleDrop: (e: React.DragEvent) => void;
    removeFile: (id: string) => Promise<void>;
    removeSelectedFile: () => Promise<void>;
    loadFiles: (silent?: boolean) => Promise<void>;
    isFilesLoading: boolean;
    isUploading: boolean;
    isDeleting: boolean;
    retryingIds: Set<string>;
    retryFile: (id: string) => Promise<void>;
    toggleAllFiles: () => void;
    toggleSelectFile: (id: string) => void;
}

export type KnowledgeFileStatus = 'processing' | 'ready' | 'failed';

export interface KnowledgeFile {
    id: string;
    name: string;
    size: number;
    type: string;
    status?: KnowledgeFileStatus;
    createdAt?: string;
    enabled?: boolean;
}

export interface KnowledgeStepProps {
    files: KnowledgeFile[];
    onChange: (files: KnowledgeFile[]) => void;
}

export type Tone = typeof ALLOWED_TONES[number];

export interface ChatHandlePropTypes {
    message: string;
    workspaceId: string;
    knowledgeIds: string[];
    provider: string;
    model: string;
    apiKey?: string;
    tone?: Tone | null;
    enabledMemory?: boolean;
    history?: string[];
}