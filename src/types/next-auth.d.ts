import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: string;
      permissions: string[];
      departmentId: string | null;
    } & DefaultSession["user"];
  }

  interface User {
    role?: string;
    permissions?: string[];
    departmentId?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: string;
    permissions?: string[];
    departmentId?: string | null;
  }
}
