export const EMAIL_FORM_ENDPOINT = "https://formsubmit.co/e54a7c68269c21e83048aad51625e3f3";

// A regular form POST works without cross-origin fetch or a preflight request.
// FormSubmit redirects successful submissions to our same-origin receipt page.
export function submitEmailForm(payload: Record<string, string>): Promise<void> {
  return new Promise((resolve, reject) => {
    const token = crypto.randomUUID();
    const frame = document.createElement("iframe");
    frame.name = "cdc-email-" + token;
    frame.title = "Response submission";
    frame.hidden = true;
    const form = document.createElement("form");
    form.method = "POST";
    form.action = EMAIL_FORM_ENDPOINT;
    form.target = frame.name;
    form.hidden = true;
    const next = new URL("email-received.html", window.location.href);
    next.searchParams.set("submission_token", token);
    for (const [name, value] of Object.entries({ ...payload, _next: next.href })) {
      const input = document.createElement("input");
      input.type = "hidden"; input.name = name; input.value = value;
      form.appendChild(input);
    }
    const cleanup = () => {
      window.clearTimeout(timeout);
      window.removeEventListener("message", received);
      form.remove(); frame.remove();
    };
    const received = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.contentWindow
        || event.data?.type !== "CDC_EMAIL_ACCEPTED" || event.data?.token !== token) return;
      cleanup(); resolve();
    };
    const timeout = window.setTimeout(() => { cleanup(); reject(new Error("Email acceptance was not confirmed.")); }, 60000);
    window.addEventListener("message", received);
    try { document.body.appendChild(frame); document.body.appendChild(form); form.submit(); }
    catch (error) { cleanup(); reject(error); }
  });
}
