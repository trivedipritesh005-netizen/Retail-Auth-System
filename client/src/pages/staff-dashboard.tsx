import { Layout } from "@/components/layout";
import { Users, AlertTriangle, CheckCircle2, Video, Maximize2 } from "lucide-react";
import { motion } from "framer-motion";

export default function StaffDashboard() {
  return (
    <Layout>
      <div className="space-y-6 pb-12">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Floor Operations</h1>
            <p className="text-muted-foreground mt-1">Live monitoring and immediate action center.</p>
          </div>
          <div className="flex items-center gap-2 bg-emerald-100 text-emerald-700 px-4 py-2 rounded-full font-semibold text-sm border border-emerald-200 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            System Online
          </div>
        </div>

        {/* Real-time Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="glass-card rounded-2xl p-6 flex items-center justify-between border-l-4 border-l-blue-500">
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-1">Current Store Occupancy</p>
              <div className="flex items-baseline gap-2">
                <h3 className="text-4xl font-black text-foreground">142</h3>
                <span className="text-sm font-medium text-muted-foreground">/ 300 capacity</span>
              </div>
            </div>
            <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center">
              <Users className="w-8 h-8 text-blue-600" />
            </div>
          </div>
          
          <div className="glass-card rounded-2xl p-6 flex items-center justify-between border-l-4 border-l-orange-500">
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-1">Items Requiring Attention</p>
              <h3 className="text-4xl font-black text-foreground">3</h3>
            </div>
            <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center">
              <AlertTriangle className="w-8 h-8 text-orange-600" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Live Camera Feeds */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Video className="w-5 h-5" /> Live Camera Feeds
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <CameraFeed title="Main Entrance (Zone A)" count={45} status="normal" />
              <CameraFeed title="Electronics Dept (Zone B)" count={32} status="warning" />
              <CameraFeed title="Checkout Area (Zone C)" count={12} status="normal" />
              <CameraFeed title="Back Aisle (Zone D)" count={5} status="normal" />
            </div>
          </div>

          {/* Activity Alerts Sidebar */}
          <div className="glass-card rounded-2xl p-0 overflow-hidden flex flex-col h-[600px]">
            <div className="p-4 border-b border-border bg-secondary/30 flex justify-between items-center">
              <h3 className="font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-orange-500" /> Activity Alerts
              </h3>
              <span className="text-xs bg-black text-white px-2 py-1 rounded-full font-bold">New</span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <AlertItem 
                title="Crowd forming at Electronics" 
                time="Just now" 
                type="warning" 
                desc="Zone B density exceeded threshold. Staff assistance recommended." 
              />
              <AlertItem 
                title="Checkout queue length" 
                time="5m ago" 
                type="info" 
                desc="Queue exceeds 5 persons. Consider opening another register." 
              />
              <AlertItem 
                title="Spill detected in Aisle 4" 
                time="12m ago" 
                type="critical" 
                desc="Maintenance required immediately in Zone D." 
              />
              <AlertItem 
                title="Entrance cleared" 
                time="25m ago" 
                type="success" 
                desc="Main entrance flow returned to normal levels." 
              />
            </div>
          </div>

        </div>
      </div>
    </Layout>
  );
}

function CameraFeed({ title, count, status }: { title: string, count: number, status: 'normal' | 'warning' }) {
  return (
    <div className="rounded-2xl overflow-hidden border border-border shadow-sm group relative">
      {/* Mock Video Container */}
      <div className="aspect-video bg-slate-900 relative">
        {/* Mock visual noise/texture for camera effect */}
        <div className="absolute inset-0 opacity-10 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZmZmIiAvPgo8cmVjdCB3aWR0aD0iMSIgaGVpZ2h0PSIxIiBmaWxsPSIjMDAwIiAvPgo8L3N2Zz4=')]"></div>
        
        {/* Abstract shapes representing people */}
        <div className="absolute inset-0 flex items-center justify-center opacity-30">
           <div className="w-full h-full flex flex-wrap gap-4 p-8 justify-center items-center">
             {Array.from({length: Math.min(count, 8)}).map((_, i) => (
                <div key={i} className="w-8 h-12 bg-white/20 rounded-full blur-[2px]"></div>
             ))}
           </div>
        </div>

        {/* Overlays */}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,1)]"></span>
          <span className="text-xs font-mono font-bold text-white/90 drop-shadow-md">LIVE REC</span>
        </div>
        <div className="absolute top-3 right-3 text-xs font-mono text-white/70">
          {new Date().toLocaleTimeString()}
        </div>
        
        {/* Expand button (decorative) */}
        <button className="absolute bottom-3 right-3 p-1.5 bg-black/50 hover:bg-black/80 rounded-md text-white/80 transition-colors opacity-0 group-hover:opacity-100">
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Info Bar */}
      <div className="bg-card p-3 flex items-center justify-between">
        <h4 className="font-semibold text-sm truncate">{title}</h4>
        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-bold ${
          status === 'warning' ? 'bg-orange-100 text-orange-700' : 'bg-secondary text-secondary-foreground'
        }`}>
          <Users className="w-3.5 h-3.5" /> {count}
        </div>
      </div>
    </div>
  )
}

function AlertItem({ title, time, desc, type }: { title: string, time: string, desc: string, type: 'warning' | 'critical' | 'info' | 'success' }) {
  const colors = {
    warning: "bg-orange-50 border-orange-200 text-orange-800",
    critical: "bg-red-50 border-red-200 text-red-800",
    info: "bg-blue-50 border-blue-200 text-blue-800",
    success: "bg-emerald-50 border-emerald-200 text-emerald-800",
  }
  
  const iconColor = {
    warning: "text-orange-500",
    critical: "text-red-500",
    info: "text-blue-500",
    success: "text-emerald-500",
  }

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className={`p-3 rounded-xl border ${colors[type]} relative overflow-hidden`}
    >
      <div className="flex justify-between items-start mb-1">
        <h4 className="font-bold text-sm flex items-center gap-1.5">
          {type === 'success' ? <CheckCircle2 className={`w-4 h-4 ${iconColor[type]}`} /> : <AlertTriangle className={`w-4 h-4 ${iconColor[type]}`} />}
          {title}
        </h4>
        <span className="text-[10px] font-semibold opacity-60 whitespace-nowrap">{time}</span>
      </div>
      <p className="text-xs opacity-80 mt-1 leading-relaxed">{desc}</p>
      
      {/* Action button for actionable alerts */}
      {(type === 'warning' || type === 'critical') && (
        <button className="mt-3 text-xs font-bold bg-white/50 hover:bg-white/80 px-3 py-1.5 rounded-lg transition-colors w-full border border-black/5">
          Acknowledge & Resolve
        </button>
      )}
    </motion.div>
  )
}
