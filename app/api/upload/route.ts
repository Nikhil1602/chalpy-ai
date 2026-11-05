import { NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { supabase } from "@/lib/supabase";
import { ALLOWED_TYPES, MAX_FILE_SIZE } from "@/lib/constants";
import { requireWorkspace } from "@/lib/session";
import { indexFile, STORAGE_BUCKET } from "@/lib/indexing";

export const runtime = "nodejs";
export const maxDuration = 60;

const EXTENSION_TYPES: Record<string, string> = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    txt: "text/plain",
    csv: "text/csv",
    md: "text/markdown",
};

/* Browsers often send an empty or odd MIME type for .md/.csv — fall back to the extension. */
function resolveType(file: File): string | null {
    if (ALLOWED_TYPES.includes(file.type)) return file.type;
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    return EXTENSION_TYPES[ext] ?? null;
}

function safeName(name: string) {
    return name.normalize("NFKD").replace(/[^\w.-]+/g, "_").replace(/_+/g, "_").slice(-120) || "file";
}

export async function POST(req: Request) {

    const auth = await requireWorkspace();
    if (!auth.ok) return auth.response;
    const { workspaceId } = auth;

    try {

        const formData = await req.formData();
        const files = formData.getAll("files").filter((f): f is File => f instanceof File);

        if (files.length === 0) {
            return NextResponse.json({ error: "No files uploaded" }, { status: 400 });
        }

        // Validate everything before uploading anything.
        for (const file of files) {
            if (!resolveType(file)) {
                return NextResponse.json({ error: `Unsupported file type: ${file.name}` }, { status: 400 });
            }
            if (file.size > MAX_FILE_SIZE) {
                return NextResponse.json({ error: `${file.name} exceeds the 10MB limit` }, { status: 400 });
            }
        }

        const uploadedFiles: { id: string }[] = [];

        for (const file of files) {

            const type = resolveType(file)!;
            const filePath = `${workspaceId}/${Date.now()}-${safeName(file.name)}`;

            const { error: uploadError } = await supabase.storage
                .from(STORAGE_BUCKET)
                .upload(filePath, file, { contentType: type });

            if (uploadError) {
                console.error("Storage upload failed:", uploadError);
                return NextResponse.json({ error: `Failed to upload ${file.name}`, files: uploadedFiles }, { status: 500 });
            }

            const savedFile = await prisma.knowledgeFile.create({
                data: { name: file.name, path: filePath, size: file.size, type, workspaceId, status: "processing" },
            });

            uploadedFiles.push(savedFile);

        }

        // Index after the response is sent; each file ends as "ready" or "failed".
        after(async () => {
            for (const f of uploadedFiles) await indexFile(f.id);
        });

        return NextResponse.json({ success: true, files: uploadedFiles });

    } catch (error) {

        console.error("Upload error:", error);
        return NextResponse.json({ error: "File upload failed" }, { status: 500 });

    }

}
