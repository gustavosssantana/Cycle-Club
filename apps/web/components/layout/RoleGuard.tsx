"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession, type SessionUser } from "../../lib/session-context";
import { Spinner } from "../ui/Feedback";

export function RoleGuard({
  allow,
  loginHref,
  children,
}: {
  allow: Array<SessionUser["role"]>;
  loginHref: string;
  children: React.ReactNode;
}) {
  const { user, loading } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!loading && (!user || !allow.includes(user.role))) {
      router.replace(loginHref);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user]);

  if (loading || !user || !allow.includes(user.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Verificando sua sessão..." />
      </div>
    );
  }

  return <>{children}</>;
}
