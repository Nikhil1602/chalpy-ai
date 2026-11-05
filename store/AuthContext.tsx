"use client";

import { createContext, useContext, useState, ReactNode, ChangeEvent } from 'react';
import { AuthContextType, AuthState, User } from '@/types';
import { useToast } from '@/hooks';
import { useRouter } from 'next/navigation';
import { signIn, signOut } from 'next-auth/react';
import axios from 'axios';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const userObj: User = {
    name: '',
    email: '',
    password: '',
    avatar: '',
}

const defaultState: AuthState = {
    hasSignUp: false,
    isVerificationSend: false,
    isVerificationResend: false,
    isLoading: false,
}

const LOGIN_ERRORS: Record<string, string> = {
    MISSING_CREDENTIALS: "Please enter your email and password.",
    INVALID_CREDENTIALS: "Incorrect email or password.",
    RATE_LIMITED: "Too many sign-in attempts. Please wait a few minutes and try again.",
    EMAIL_NOT_VERIFIED: "Please verify your email first. Check your inbox or resend the verification link.",
};

const SIGNUP_ERRORS: Record<string, string> = {
    USER_EXISTS: "An account with this email already exists. Try signing in instead.",
    MISSING_FIELDS: "Please fill in all required fields.",
    INVALID_EMAIL: "Please enter a valid email address.",
    WEAK_PASSWORD: "Password must be at least 8 characters.",
    EMAIL_SEND_FAILED: "Your account was created but we couldn't send the verification email. Use \"Resend verification\" to try again.",
    RATE_LIMITED: "Too many attempts. Please try again in a few minutes.",
};

function errorCode(err: unknown): string | undefined {
    if (axios.isAxiosError(err)) return err.response?.data?.error;
    return undefined;
}

export function AuthProvider({ children }: { children: ReactNode }) {

    const [user, setUser] = useState<User>({ ...userObj });
    const [authState, setAuthState] = useState<AuthState>({ ...defaultState });
    const { showToast } = useToast();
    const router = useRouter();

    // Functional updates so async handlers never overwrite newer state with a stale copy.
    const patchState = (patch: Partial<AuthState>) => setAuthState(prev => ({ ...prev, ...patch }));

    const login = async () => {

        try {

            patchState({ isLoading: true });
            const { email, password } = user;

            const result = await signIn("credentials", { email: email.trim(), password, redirect: false });

            if (result?.ok && !result.error) {
                showToast("Login successful!", "success");
                router.push("/dashboard");
                return;
            }

            const code = result?.error ?? "";
            showToast(LOGIN_ERRORS[code] ?? "Unable to sign in. Please try again.", "error");

            if (code === "EMAIL_NOT_VERIFIED") patchState({ isVerificationResend: true });

        } catch (error) {

            console.error("Login error:", error);
            showToast("An error occurred during login. Please try again.", "error");

        } finally {

            patchState({ isLoading: false });

        }

    };

    const signup = async () => {

        try {

            const { email, password, name } = user;
            patchState({ isLoading: true });

            const resp = await axios.post('/api/register', { email: email.trim(), password, name: name.trim() });

            showToast(resp.data?.message ?? "Registration successful! Please check your email to verify your account.", "success");
            patchState({ isVerificationSend: true });
            setTimeout(() => patchState({ hasSignUp: false, isVerificationSend: false }), 2500);

        } catch (error) {

            const code = errorCode(error);
            console.error("Signup error:", error);
            showToast((code && SIGNUP_ERRORS[code]) || "Registration failed. Please try again.", "error");

        } finally {

            patchState({ isLoading: false });

        }

    };

    const logout = async () => {

        setUser({ ...userObj });
        await signOut({ callbackUrl: "/auth" });

    };

    const forgotPassword = async () => {

        if (!user.email.trim()) {
            showToast("Enter your email address first.", "error");
            return;
        }

        try {
            patchState({ isLoading: true });
            await axios.post('/api/forgot', { email: user.email.trim() });
            showToast("If an account exists for this email, a reset link has been sent.", "success");
        } catch (error) {
            showToast(errorCode(error) === "RATE_LIMITED" ? SIGNUP_ERRORS.RATE_LIMITED : "Could not send reset email. Please try again.", "error");
        } finally {
            patchState({ isLoading: false });
        }

    };

    const resendVerification = async () => {

        if (!user.email.trim()) {
            showToast("Enter your email address first.", "error");
            return;
        }

        try {
            patchState({ isLoading: true });
            await axios.post('/api/resend-verification', { email: user.email.trim() });
            patchState({ isVerificationResend: false });
            showToast("If your account is unverified, a new verification email has been sent.", "success");
        } catch (error) {
            showToast(errorCode(error) === "RATE_LIMITED" ? SIGNUP_ERRORS.RATE_LIMITED : "Could not send verification email. Please try again.", "error");
        } finally {
            patchState({ isLoading: false });
        }

    };

    const handleAuthChange = (e: ChangeEvent<HTMLInputElement>) => {

        const { name, value } = e.target;
        setUser(prev => ({ ...prev, [name]: value }));

    }

    const handleAuthState = (name = "isLoading", value = false) => {
        setAuthState(prev => ({ ...prev, [name]: value }));
    }

    const values = { user, authState, handleAuthState, isAuthenticated: user.email !== '', login, logout, signup, forgotPassword, resendVerification, handleAuthChange }

    return (
        <AuthContext.Provider value={values}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {

    const context = useContext(AuthContext);

    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }

    return context;

}
