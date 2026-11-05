"use client";

import { footerLinks } from "@/lib/constants";
import logoImg from "@/public/logo.png"
import Image from "next/image";
import Link from "next/link";

const Footer = () => {
    return (
        <footer className="border-t border-gray-600/40 bg-card/30">
            <div className="container mx-auto px-4 md:px-8 py-12">
                <div className="grid gap-8 sm:grid-cols-[2fr_repeat(auto-fit,minmax(120px,1fr))]">
                    {/* Brand */}
                    <div>
                        <div className="flex items-center gap-2 mb-4">
                            <Image src={logoImg} alt="Chalpy AI Logo" width={45} height={45} />
                        </div>
                        <p className="text-sm text-gray-500 leading-relaxed max-w-xs">
                            Build branded AI chatbots trained on your data — powered by your AI models.
                        </p>
                    </div>

                    {/* Links */}
                    {Object.entries(footerLinks).map(([category, links]) => (
                        <div key={category}>
                            <h4 className="text-sm font-semibold text-foreground mb-4">{category}</h4>
                            <ul className="space-y-2">
                                {links.map((link) => (
                                    <li key={link.id}>
                                        <Link href={link.href} className="text-sm text-gray-500 hover:text-foreground transition-colors">
                                            {link.name}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>

                <div className="mt-12 pt-6 border-t border-gray-600/40 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-xs text-gray-500">
                        © {new Date().getFullYear()} Chalpy AI. All rights reserved.
                    </p>
                    <div className="flex items-center gap-4">
                        <Link target="_blank" rel="noopener noreferrer" href="https://github.com/Nikhil1602" className="text-xs text-muted-foreground hover:text-orange-500 transition-colors">GitHub</Link>
                        <Link target="_blank" rel="noopener noreferrer" href="https://www.linkedin.com/in/nikhil-barot-508968223/" className="text-xs text-muted-foreground hover:text-orange-500 transition-colors">LinkedIn</Link>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
