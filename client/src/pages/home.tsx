import { Link, useLocation } from "wouter";
import { ShieldAlert, Users, ArrowRight, Store } from "lucide-react";
import { motion } from "framer-motion";
import { useUser } from "@/hooks/use-auth";
import { useEffect } from "react";

export default function Home() {
  const [, setLocation] = useLocation();
  const { data: user, isLoading } = useUser();

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      setLocation(`/${user.role}-dashboard`);
    }
  }, [user, setLocation]);

  if (isLoading) return null;

  return (
    <div className="min-h-screen bg-background relative overflow-hidden flex items-center justify-center p-4">
      {/* Decorative Background Elements */}
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.03] pointer-events-none" />
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-500/20 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-5xl w-full z-10 space-y-16">
        <div className="text-center space-y-6">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="w-20 h-20 mx-auto bg-white shadow-xl shadow-primary/20 rounded-2xl flex items-center justify-center border border-border"
          >
            <Store className="w-10 h-10 text-primary" />
          </motion.div>
          <motion.h1 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-5xl md:text-7xl font-bold text-foreground"
          >
            Retail<span className="text-gradient">Vision</span> OS
          </motion.h1>
          <motion.p 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="text-xl text-muted-foreground max-w-2xl mx-auto"
          >
            Intelligent store analytics and real-time monitoring platform. Select your operational role to continue.
          </motion.p>
        </div>

        <motion.div 
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto"
        >
          {/* Admin Card */}
          <Link href="/admin-login" className="group block">
            <div className="h-full glass-card rounded-3xl p-8 transition-all duration-300 hover:shadow-2xl hover:shadow-primary/20 hover:-translate-y-1 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-3xl group-hover:bg-primary/20 transition-colors" />
              
              <div className="w-14 h-14 bg-blue-100 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <ShieldAlert className="w-7 h-7 text-primary" />
              </div>
              
              <h2 className="text-2xl font-bold mb-3">Administrator Portal</h2>
              <p className="text-muted-foreground mb-8">
                Access deep store analytics, customer heatmaps, conversion tracking, and comprehensive reporting tools.
              </p>
              
              <div className="flex items-center text-primary font-semibold group-hover:gap-3 gap-2 transition-all">
                Enter Portal <ArrowRight className="w-5 h-5" />
              </div>
            </div>
          </Link>

          {/* Staff Card */}
          <Link href="/staff-login" className="group block">
            <div className="h-full glass-card rounded-3xl p-8 transition-all duration-300 hover:shadow-2xl hover:shadow-indigo-500/20 hover:-translate-y-1 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl group-hover:bg-indigo-500/20 transition-colors" />
              
              <div className="w-14 h-14 bg-indigo-100 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <Users className="w-7 h-7 text-indigo-600" />
              </div>
              
              <h2 className="text-2xl font-bold mb-3">Floor Staff Portal</h2>
              <p className="text-muted-foreground mb-8">
                Monitor live floor cameras, track real-time occupancy, and respond to immediate activity alerts.
              </p>
              
              <div className="flex items-center text-indigo-600 font-semibold group-hover:gap-3 gap-2 transition-all">
                Enter Portal <ArrowRight className="w-5 h-5" />
              </div>
            </div>
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
