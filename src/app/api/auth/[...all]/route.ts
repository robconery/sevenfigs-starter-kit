import { createAuth } from "@/adapters/auth/auth";

// Better Auth's endpoints: code sign-in, OAuth callbacks, sessions, sign out.
export const GET = (request: Request) => createAuth().handler(request);
export const POST = (request: Request) => createAuth().handler(request);
