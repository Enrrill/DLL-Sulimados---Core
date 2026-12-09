import { QueryClient } from "@tanstack/react-query";

/** Caché única de TanStack Query; también se limpia al cerrar sesión. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});
