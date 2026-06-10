import { QueryClient } from "@tanstack/react-query";

/**
 * Single shared QueryClient so non-component modules (e.g. the auth flow) can
 * invalidate or seed cached queries after side effects like cart merge on login.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});
