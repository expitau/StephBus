// Take private/index.html, encrypt it, insert as a blob in src/index.html, and save to dist/
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";

const password = (await readFile("src/private/encryption_password", "utf8")).trim().toLowerCase();

async function encryptContent(content: string, password: string): Promise<string> {
    const encrypted = await crypto.subtle.encrypt(
        {
            name: "AES-GCM",
            iv: new TextEncoder().encode("stephbus-website-random-iv"),
            additionalData: new TextEncoder().encode("Additional data used to verify decryption")
        },
        await crypto.subtle.importKey(
            "raw",
            await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password)),
            "AES-GCM",
            false,
            ["encrypt"]
        ),
        new TextEncoder().encode(content)
    );
    const encryptedBase64 = Buffer.from(encrypted).toString("base64");;
    return encryptedBase64;
}

const site = await readFile("src/index.html", "utf8");
const config = await readFile("src/private/config.json", "utf8");

const inlined = site.replaceAll("<!-- ENCRYPTED_CONFIG -->", await encryptContent(config, password));

await writeFile("public/index.html", inlined);

// First remove everything in private enc
await rm("src/private_enc", { recursive: true });
await mkdir("src/private_enc");

for (const file of await readdir("src/private")) {
    if (file === "encryption_password") continue;
    await writeFile(`src/private_enc/${file}`, await encryptContent(await readFile(`src/private/${file}`, "utf8"), password));
}
