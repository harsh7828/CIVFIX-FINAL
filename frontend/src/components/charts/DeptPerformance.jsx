import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { CHART_COLORS } from '../../utils/constants';

export default function DeptPerformance({ data = [] }) {
  if (data.length === 0) {
    return <div className="flex items-center justify-center h-64 text-gray-400 text-sm">No data available</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} layout="vertical" margin={{ left: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 11, fill: '#718096' }} domain={[0, 100]} />
        <YAxis
          type="category"
          dataKey="name"
          tick={{ fontSize: 12, fill: '#4A5568' }}
          width={150}
        />
        <Tooltip
          contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '13px' }}
          formatter={(value) => [`${value}%`, 'Resolution Rate']}
        />
        <Bar dataKey="resolutionRate" radius={[0, 6, 6, 0]} barSize={24}>
          {data.map((_, index) => (
            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
