import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "BaratoHoje — peças de PC usadas perto de você";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const logo = await readFile(join(process.cwd(), "public/logo-baratohoje.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "72px",
          background: "linear-gradient(165deg, #2a2a2a 0%, #1f1f1f 48%, #0f68e3 100%)",
        }}
      >
        <img src={src} width={560} height={170} alt="" />
        <div
          style={{
            marginTop: 36,
            color: "#ffffff",
            fontSize: 54,
            fontWeight: 700,
            lineHeight: 1.15,
          }}
        >
          Peças de PC usadas perto de você
        </div>
        <div
          style={{
            marginTop: 18,
            color: "#fdd803",
            fontSize: 28,
          }}
        >
          Marketplace, OLX e preço das lojas
        </div>
      </div>
    ),
    size,
  );
}
