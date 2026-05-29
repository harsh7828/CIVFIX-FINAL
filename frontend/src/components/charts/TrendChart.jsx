import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function TrendChart({ data = [] }) {
  if (data.length === 0) {
    return <div className="flex items-center justify-center h-64 text-gray-400 text-sm">No data available</div>;
  }

  const formatted = data.map((item) => ({
    ...item,
    date: item.date ? new Date(item.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '',
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={formatted}>
        <defs>
          <linearGradient id="colorCreated" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#1F3A5F" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#1F3A5F" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="colorResolved" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#27A85E" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#27A85E" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#718096' }} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: '#718096' }} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '13px' }} />
        <Area type="monotone" dataKey="created" stroke="#1F3A5F" fillOpacity={1} fill="url(#colorCreated)" strokeWidth={2} name="Created" />
        <Area type="monotone" dataKey="resolved" stroke="#27A85E" fillOpacity={1} fill="url(#colorResolved)" strokeWidth={2} name="Resolved" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
