import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { z } from "zod";

export function useUser() {
  return useQuery({
    queryKey: [api.user.me.path],
    queryFn: async () => {
      const res = await fetch(api.user.me.path, { credentials: "include" });
      if (res.status === 401) return null;
      if (!res.ok) throw new Error("Failed to fetch user profile");
      
      const data = await res.json();
      const result = api.user.me.responses[200].safeParse(data);
      if (!result.success) {
        console.error("Zod validation error (user.me):", result.error);
        throw new Error("Invalid user data format");
      }
      return result.data;
    },
    staleTime: Infinity, // Don't refetch constantly, rely on mutations to invalidate
  });
}

export function useAdminLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (credentials: z.infer<typeof api.admin.login.input>) => {
      const validated = api.admin.login.input.parse(credentials);
      const res = await fetch(api.admin.login.path, {
        method: api.admin.login.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        if (res.status === 401) throw new Error(data.message || "Invalid credentials");
        throw new Error("An error occurred during login");
      }
      
      return api.admin.login.responses[200].parse(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.user.me.path] });
    },
  });
}

export function useStaffLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (credentials: z.infer<typeof api.staff.login.input>) => {
      const validated = api.staff.login.input.parse(credentials);
      const res = await fetch(api.staff.login.path, {
        method: api.staff.login.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        if (res.status === 401) throw new Error(data.message || "Invalid credentials");
        throw new Error("An error occurred during login");
      }
      
      return api.staff.login.responses[200].parse(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.user.me.path] });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await fetch(api.user.logout.path, {
        method: api.user.logout.method,
        credentials: "include",
      });
      if (!res.ok) throw new Error("Logout failed");
      return res.json();
    },
    onSuccess: () => {
      // Clear the cache and reset user to null
      queryClient.setQueryData([api.user.me.path], null);
      queryClient.invalidateQueries({ queryKey: [api.user.me.path] });
    },
  });
}
