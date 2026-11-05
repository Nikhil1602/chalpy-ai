import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

/*
  Renders chat messages. Raw HTML is not allowed (react-markdown default) and unsafe link
  protocols are stripped. Colours use currentColor so it works on light and dark chat themes.
*/
export function MarkdownRenderer({ content, className = "" }: { content: string, className?: string }) {

    return (
        <div className={cn("text-sm leading-relaxed space-y-2 [&>*:first-child]:mt-0", className)}>
            <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                    p: ({ children }) => <p className="whitespace-pre-wrap">{children}</p>,
                    strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                    ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
                    ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
                    // Links leave the chat (and the iframe) instead of navigating inside it.
                    a: ({ children, href }) => (
                        <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2 [overflow-wrap:anywhere]">{children}</a>
                    ),
                    code: ({ children }) => <code className="rounded bg-current/10 px-1 py-0.5 font-mono text-[0.85em]">{children}</code>,
                    pre: ({ children }) => <pre className="my-1 overflow-x-auto rounded bg-current/10 p-2 text-[0.85em] [&_code]:bg-transparent [&_code]:p-0">{children}</pre>,
                    table: ({ children }) => <div className="overflow-x-auto"><table className="text-xs border-collapse">{children}</table></div>,
                    th: ({ children }) => <th className="border border-current/20 px-2 py-1 text-left">{children}</th>,
                    td: ({ children }) => <td className="border border-current/20 px-2 py-1">{children}</td>,
                }}
            >
                {content}
            </ReactMarkdown>
        </div>
    );

}
