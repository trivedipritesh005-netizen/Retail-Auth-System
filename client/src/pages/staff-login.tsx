import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useStaffLogin, useUser } from "@/hooks/use-auth";
import { Users, ArrowLeft, Loader2 } from "lucide-react";
import { motion } from "framer-motion";

export default function StaffLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  
  const [, setLocation] = useLocation();
  const { data: user, isLoading: isAuthLoading } = useUser();
  const loginMutation = useStaffLogin();

  useEffect(() => {
    if (user) setLocation(`/${user.role}-dashboard`);
  }, [user, setLocation]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await loginMutation.mutateAsync({ username, password });
      setLocation("/staff-dashboard");
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (isAuthLoading) return null;

  return (
    <div className="min-h-screen bg-background flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      <div className="absolute top-0 w-full h-96 bg-gradient-to-b from-indigo-500/10 to-transparent pointer-events-none" />
      
      <div className="sm:mx-auto sm:w-full sm:max-w-md z-10">
        <Link href="/" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground mb-8 transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Role Selection
        </Link>
        
        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="glass-card rounded-3xl p-8 sm:p-10"
        >
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center border border-indigo-200">
              <Users className="w-8 h-8 text-indigo-600" />
            </div>
          </div>
          
          <h2 className="text-center text-3xl font-bold text-foreground mb-2">Staff Portal</h2>
          <p className="text-center text-muted-foreground mb-8">Sign in to monitor live floor activities</p>

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-xl text-destructive text-sm font-medium">
                {error}
              </div>
            )}
            
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">Username</label>
              <input
                type="text"
                required
                className="w-full px-4 py-3 rounded-xl bg-secondary/50 border border-border focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all duration-200"
                placeholder="Enter staff username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">Password</label>
              <input
                type="password"
                required
                className="w-full px-4 py-3 rounded-xl bg-secondary/50 border border-border focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all duration-200"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={loginMutation.isPending}
              className="w-full flex items-center justify-center py-3 px-4 rounded-xl text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-500/30 font-semibold shadow-lg shadow-indigo-600/25 transition-all duration-200 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loginMutation.isPending ? (
                <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Authenticating...</>
              ) : "Access Live Monitoring"}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-border text-center text-sm text-muted-foreground">
            Use <span className="font-mono bg-secondary px-1 rounded">staff</span> / <span className="font-mono bg-secondary px-1 rounded">password</span> for demo
          </div>
        </motion.div>
      </div>
    </div>
  );
}
