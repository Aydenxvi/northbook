// next-auth re-exports its Session/User/JWT types from @auth/core rather
// than declaring them locally, so `declare module "next-auth"` would create
// a disconnected ambient interface instead of merging. Augmenting the
// @auth/core modules directly is what actually takes effect.
import type { DefaultSession } from "@auth/core/types";

declare module "@auth/core/types" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
  }

  interface User {
    id: string;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
  }
}
