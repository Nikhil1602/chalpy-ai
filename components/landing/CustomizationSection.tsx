"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import Image from "next/image";
import logoImg from "@/public/logo.png"
import AnimatedSection from "@/components/landing/AnimatedSection";
import { cn } from "@/lib/utils";

/* A small, working preview of the real theme options in the chatbot editor. */

const COLORS = [
    { name: "Orange", value: "#f97316" },
    { name: "Indigo", value: "#6366f1" },
    { name: "Emerald", value: "#10b981" },
    { name: "Rose", value: "#e11d48" },
    { name: "Slate", value: "#334155" },
];

const FONTS = [
    { name: "Inter", css: '"Inter", system-ui, sans-serif' },
    { name: "Poppins", css: '"Poppins", system-ui, sans-serif' },
    { name: "Lato", css: '"Lato", system-ui, sans-serif' },
];

const POSITIONS = ["Bottom right", "Bottom left", "Top right", "Top left"] as const;

const chip = (active: boolean) =>
    cn("text-center text-xs py-2 rounded-lg border cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-orange-500/60",
        active ? "border-orange-500/40 bg-orange-500/10 text-orange-400" : "border-border bg-muted text-muted-foreground hover:text-foreground");

const CustomizationSection = () => {

    const [color, setColor] = useState(COLORS[0]);
    const [font, setFont] = useState(FONTS[0]);
    const [position, setPosition] = useState<(typeof POSITIONS)[number]>("Bottom right");

    const top = position.startsWith("Top");
    const left = position.endsWith("left");

    return (
        <section className="section-padding relative">
            <div className="absolute inset-0 bg-linear-to-b from-background via-secondary/10 to-background" />
            <div className="container relative z-10 mx-auto max-w-5xl">

                <AnimatedSection className="text-center mb-12 sm:mb-16">
                    <span className="text-xs font-semibold uppercase tracking-widest text-orange-500 mb-4 block">Customization</span>
                    <h2 className="text-3xl md:text-5xl font-bold mb-4">
                        Fully Aligned With <span className="gradient-text">Your Brand</span>
                    </h2>
                    <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto">
                        Colours, fonts, logo, launcher and position: try it below. These are the same options you get in the editor.
                    </p>
                </AnimatedSection>

                <AnimatedSection delay={0.15}>
                    <div className="border border-border rounded-xl p-4 sm:p-6 md:p-8 glow-sm">
                        <div className="grid md:grid-cols-2 gap-8">

                            {/* Controls */}
                            <div className="space-y-6">
                                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Try the design controls</div>

                                <fieldset>
                                    <legend className="text-sm text-foreground font-medium mb-2">Brand colour</legend>
                                    <div className="flex flex-wrap gap-3">
                                        {COLORS.map((c) => (
                                            <button
                                                key={c.value}
                                                type="button"
                                                aria-label={c.name}
                                                aria-pressed={color.value === c.value}
                                                onClick={() => setColor(c)}
                                                className={cn("w-9 h-9 rounded-full cursor-pointer transition-transform hover:scale-110 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/60",
                                                    color.value === c.value && "ring-2 ring-offset-2 ring-offset-background ring-foreground/50")}
                                                style={{ backgroundColor: c.value }}
                                            />
                                        ))}
                                    </div>
                                </fieldset>

                                <fieldset>
                                    <legend className="text-sm text-foreground font-medium mb-2">Font</legend>
                                    <div className="grid grid-cols-3 gap-2">
                                        {FONTS.map((f) => (
                                            <button key={f.name} type="button" aria-pressed={font.name === f.name} onClick={() => setFont(f)} className={chip(font.name === f.name)} style={{ fontFamily: f.css }}>
                                                {f.name}
                                            </button>
                                        ))}
                                    </div>
                                </fieldset>

                                <fieldset>
                                    <legend className="text-sm text-foreground font-medium mb-2">Widget position</legend>
                                    <div className="grid grid-cols-2 gap-2">
                                        {POSITIONS.map((pos) => (
                                            <button key={pos} type="button" aria-pressed={position === pos} onClick={() => setPosition(pos)} className={chip(position === pos)}>
                                                {pos}
                                            </button>
                                        ))}
                                    </div>
                                </fieldset>
                            </div>

                            {/* Live preview: a tiny "website" with the widget in the chosen corner */}
                            <div className="relative min-h-[360px] rounded-lg border border-border bg-muted/40 p-3 sm:p-4" aria-label="Widget preview" role="img">
                                <div className={cn("absolute w-[min(260px,calc(100%-24px))] transition-all duration-300", top ? "top-3" : "bottom-3", left ? "left-3" : "right-3")} style={{ fontFamily: font.css }}>
                                    <div className="rounded-2xl border border-border bg-white overflow-hidden shadow-lg">
                                        <div className="px-3 py-2.5 flex items-center gap-2 text-white" style={{ backgroundColor: color.value }}>
                                            <Image src={logoImg} alt="" width={24} height={24} className="rounded-full bg-white/20 p-0.5" />
                                            <span className="text-sm font-semibold">Acme Assistant</span>
                                        </div>
                                        <div className="p-3 space-y-2 text-xs text-slate-800">
                                            <div className="rounded-xl rounded-bl-sm bg-slate-100 px-3 py-2 w-fit max-w-[85%]">👋 Hi! How can I help?</div>
                                            <div className="ml-auto rounded-xl rounded-br-sm px-3 py-2 w-fit max-w-[85%] text-white" style={{ backgroundColor: color.value }}>What is your refund policy?</div>
                                            <div className="rounded-xl rounded-bl-sm bg-slate-100 px-3 py-2 w-fit max-w-[85%]">You can request a refund within 30 days of delivery.</div>
                                        </div>
                                        <div className="border-t border-slate-200 px-3 py-2 flex items-center gap-2">
                                            <span className="text-xs text-slate-400 flex-1">Type a message…</span>
                                            <span className="w-6 h-6 rounded-full flex items-center justify-center text-white" style={{ backgroundColor: color.value }}><Send className="w-3 h-3" /></span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                        </div>
                    </div>
                </AnimatedSection>
            </div>
        </section>
    );

};

export default CustomizationSection;
