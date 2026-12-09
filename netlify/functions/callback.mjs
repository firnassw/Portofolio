export const config = {
  path: "/api/callback",
};

function readCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function safeJson(obj) {
  return JSON.stringify(obj)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function renderHandshakePage(status, payload) {
  const serializedPayload = safeJson(payload);
  const statusLit = status === "success" ? "success" : "error";

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Authorizing...</title>
  </head>
  <body>
    <p>Authorizing with GitHub...</p>
    <script>
      (function () {
        var targetOrigin = window.location.origin;
        var message = "authorization:github:${statusLit}:" + ${safeJson(serializedPayload)};

        function receiveMessage(e) {
          if (e.origin !== targetOrigin) return;
          window.removeEventListener("message", receiveMessage, false);
          if (window.opener) {
            window.opener.postMessage(message, e.origin);
          }
          window.close();
        }

        window.addEventListener("message", receiveMessage, false);
        if (window.opener) {
          window.opener.postMessage("authorizing:github", targetOrigin);
        }
      })();
    </script>
  </body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'",
      "Set-Cookie":
        "decap_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/callback; Max-Age=0",
    },
  });
}

export default async function handler(req) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  const expectedState = readCookie(
    req.headers.get("cookie"),
    "decap_oauth_state"
  );

  if (oauthError) {
    return renderHandshakePage("error", {
      error: url.searchParams.get("error_description") || oauthError,
    });
  }

  if (!code || !state || !expectedState || state !== expectedState) {
    return renderHandshakePage("error", {
      error: "Invalid OAuth state or missing authorization code.",
    });
  }

  const clientId =
    globalThis.Netlify?.env?.get("GITHUB_CLIENT_ID") ||
    process.env.GITHUB_CLIENT_ID;
  const clientSecret =
    globalThis.Netlify?.env?.get("GITHUB_CLIENT_SECRET") ||
    process.env.GITHUB_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return renderHandshakePage("error", {
      error: "Server is missing GITHUB_CLIENT_ID or GITHUB_CLIENT_SECRET.",
    });
  }

  try {
    const tokenRes = await fetch(
      "https://github.com/login/oauth/access_token",
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
        }),
      }
    );

    const data = await tokenRes.json();
    if (!tokenRes.ok || !data.access_token) {
      return renderHandshakePage("error", {
        error:
          data.error_description ||
          data.error ||
          "Failed to exchange GitHub OAuth code for access token.",
      });
    }

    return renderHandshakePage("success", {
      token: data.access_token,
      provider: "github",
    });
  } catch (err) {
    return renderHandshakePage("error", {
      error: err instanceof Error ? err.message : "OAuth token request failed.",
    });
  }
}
