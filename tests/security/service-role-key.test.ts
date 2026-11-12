import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

/**
 * Security test: Verify the Supabase service-role key is never included
 * in client-facing code or environment variables exposed to the browser.
 */

describe("service-role key secrecy", () => {
  it("should not include service-role key in NEXT_PUBLIC_ env vars", () => {
    const envExample = fs.readFileSync(
      path.resolve(__dirname, "../../.env.example"),
      "utf-8"
    );

    // .env.example should not contain SUPABASE_SERVICE_ROLE_KEY with NEXT_PUBLIC_ prefix
    const lines = envExample.split("\n");
    const publicServiceRoleLines = lines.filter(
      (line) =>
        line.startsWith("NEXT_PUBLIC_") && line.includes("SERVICE_ROLE")
    );
    expect(publicServiceRoleLines).toHaveLength(0);
  });

  it("should not export service-role key from client supabase module", () => {
    const clientSource = fs.readFileSync(
      path.resolve(__dirname, "../../lib/supabase/client.ts"),
      "utf-8"
    );

    // Client module should only use anon key, not service role key
    expect(clientSource).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(clientSource).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  });

  it("should restrict service-role key to server module only", () => {
    const serverSource = fs.readFileSync(
      path.resolve(__dirname, "../../lib/supabase/server.ts"),
      "utf-8"
    );

    expect(serverSource).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(serverSource).toContain("SERVER-ONLY");
  });

  it("should not include service-role key in any client-side component", () => {
    // Check that no files in app/ or components/ reference the service role key
    const appDir = path.resolve(__dirname, "../../app");
    const componentsDir = path.resolve(__dirname, "../../components");

    const checkDir = (dir: string): string[] => {
      if (!fs.existsSync(dir)) return [];
      const entries = fs.readdirSync(dir, { recursive: true });
      const violations: string[] = [];
      for (const entry of entries) {
        const fullPath = path.join(dir, entry as string);
        try {
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) continue;
        } catch {
          continue;
        }
        if (!fullPath.endsWith(".ts") && !fullPath.endsWith(".tsx")) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        if (content.includes("SUPABASE_SERVICE_ROLE_KEY")) {
          violations.push(fullPath);
        }
      }
      return violations;
    };

    const appViolations = checkDir(appDir);
    const componentsViolations = checkDir(componentsDir);

    expect([...appViolations, ...componentsViolations]).toHaveLength(0);
  });
});