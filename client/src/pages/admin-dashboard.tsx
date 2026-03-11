import { Layout } from "@/components/layout";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { TrendingUp, Users, ShoppingBag, Clock, FileText, Download } from "lucide-react";

// Mock Data for charts
const analyticsData = [
  { time: '09:00', visitors: 45, conversion: 12 },
  { time: '11:00', visitors: 120, conversion: 25 },
  { time: '13:00', visitors: 280, conversion: 45 },
  { time: '15:00', visitors: 210, conversion: 38 },
  { time: '17:00', visitors: 340, conversion: 52 },
  { time: '19:00', visitors: 180, conversion: 30 },
  { time: '21:00', visitors: 60, conversion: 15 },
];

export default function AdminDashboard() {
  return (
    <Layout>
      <div className="space-y-8 pb-12">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Store Analytics</h1>
            <p className="text-muted-foreground mt-1">Real-time overview of store performance and traffic.</p>
          </div>
          <button className="flex items-center gap-2 bg-white border border-border px-4 py-2 rounded-lg text-sm font-semibold hover:bg-secondary/50 transition-colors shadow-sm">
            <Download className="w-4 h-4" /> Export Report
          </button>
        </div>

        {/* Top KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <KpiCard 
            title="Total Visitors Today" 
            value="1,245" 
            trend="+14.5%" 
            icon={<Users className="text-blue-500 w-6 h-6" />} 
          />
          <KpiCard 
            title="Conversion Rate" 
            value="18.2%" 
            trend="+2.1%" 
            icon={<TrendingUp className="text-emerald-500 w-6 h-6" />} 
          />
          <KpiCard 
            title="Avg. Dwell Time" 
            value="24m 10s" 
            trend="-1.5%" 
            trendDown 
            icon={<Clock className="text-orange-500 w-6 h-6" />} 
          />
          <KpiCard 
            title="Active Sections" 
            value="8 / 12" 
            trend="Stable" 
            icon={<ShoppingBag className="text-purple-500 w-6 h-6" />} 
            neutralTrend
          />
        </div>

        {/* Charts & Visualizations Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Main Traffic Chart */}
          <div className="lg:col-span-2 glass-card rounded-2xl p-6">
            <h3 className="text-lg font-bold mb-6">Visitor Traffic vs Conversion</h3>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analyticsData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorVisitors" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{fill: 'hsl(var(--muted-foreground))', fontSize: 12}} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{fill: 'hsl(var(--muted-foreground))', fontSize: 12}} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)' }}
                  />
                  <Area type="monotone" dataKey="visitors" stroke="hsl(var(--primary))" strokeWidth={3} fillOpacity={1} fill="url(#colorVisitors)" />
                  <Line type="monotone" dataKey="conversion" stroke="#10b981" strokeWidth={3} dot={{r: 4, strokeWidth: 2}} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Customer Movement Heatmap (Mock) */}
          <div className="glass-card rounded-2xl p-6 flex flex-col">
            <h3 className="text-lg font-bold mb-4">Floor Heatmap Overview</h3>
            <div className="flex-1 rounded-xl bg-slate-900 relative overflow-hidden flex items-center justify-center p-4 min-h-[300px]">
              {/* Abstract heatmap visualization */}
              <div className="absolute inset-0 opacity-40 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900 via-slate-900 to-slate-900"></div>
              
              {/* Hotspots */}
              <div className="absolute top-[20%] left-[30%] w-24 h-24 bg-red-500 rounded-full blur-2xl opacity-60 animate-pulse"></div>
              <div className="absolute bottom-[30%] right-[20%] w-32 h-32 bg-orange-500 rounded-full blur-2xl opacity-50"></div>
              <div className="absolute top-[40%] right-[40%] w-16 h-16 bg-yellow-400 rounded-full blur-xl opacity-40"></div>
              
              {/* Store layout lines */}
              <div className="absolute inset-4 border-2 border-slate-700/50 rounded-lg"></div>
              <div className="absolute top-1/2 left-4 right-4 h-0.5 bg-slate-700/50"></div>
              <div className="absolute left-1/3 top-4 bottom-4 w-0.5 bg-slate-700/50"></div>
              
              <div className="z-10 bg-black/50 backdrop-blur-sm px-4 py-2 rounded-lg text-white/80 text-sm font-medium border border-white/10">
                Live Zone Activity
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
              <span>Low</span>
              <div className="h-2 flex-1 mx-4 rounded-full bg-gradient-to-r from-blue-500 via-yellow-400 to-red-500 opacity-80"></div>
              <span>High</span>
            </div>
          </div>

        </div>

        {/* Reports Section */}
        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold">Recent Automated Reports</h3>
            <button className="text-sm font-medium text-primary hover:underline">View All</button>
          </div>
          <div className="space-y-4">
            {[
              { name: "Weekly Operations Summary", date: "Today, 08:00 AM", size: "2.4 MB" },
              { name: "End of Month Conversion Analysis", date: "Oct 31, 18:00 PM", size: "5.1 MB" },
              { name: "Dwell Time Optimization Recommendations", date: "Oct 28, 14:30 PM", size: "1.2 MB" },
            ].map((report, i) => (
              <div key={i} className="flex items-center justify-between p-4 rounded-xl border border-border/50 hover:bg-secondary/30 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground">{report.name}</h4>
                    <p className="text-sm text-muted-foreground">{report.date} • {report.size}</p>
                  </div>
                </div>
                <button className="p-2 text-muted-foreground hover:text-primary transition-colors">
                  <Download className="w-5 h-5" />
                </button>
              </div>
            ))}
          </div>
        </div>

      </div>
    </Layout>
  );
}

function KpiCard({ title, value, trend, icon, trendDown = false, neutralTrend = false }: any) {
  return (
    <div className="glass-card rounded-2xl p-6">
      <div className="flex justify-between items-start mb-4">
        <div className="p-3 bg-secondary/80 rounded-xl">
          {icon}
        </div>
        {!neutralTrend && (
          <span className={`text-sm font-bold px-2.5 py-1 rounded-full ${trendDown ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
            {trend}
          </span>
        )}
        {neutralTrend && (
          <span className="text-sm font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {trend}
          </span>
        )}
      </div>
      <div>
        <p className="text-sm font-medium text-muted-foreground mb-1">{title}</p>
        <h3 className="text-3xl font-black text-foreground">{value}</h3>
      </div>
    </div>
  )
}
