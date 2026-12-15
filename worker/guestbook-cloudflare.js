import invitation from "./index.js";

const apiPaths = new Set(["/api/messages", "/api/rsvp"]);

export default {
  fetch(request, env) {
    if (!apiPaths.has(new URL(request.url).pathname)) {
      return new Response("Not found", { status: 404 });
    }
    // GitHub Pages serves the invitation. This Worker only serves the guestbook and RSVP APIs.
    return invitation.fetch(request, env);
  },
};
