import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { CHART_COLORS } from '../../utils/constants';
import { getIssueTypeLabel } from '../../utils/formatters';

export default function SeverityChart({ data = [] }) {
  const chartData = data.map((item) => ({
    name: getIssueTypeLabel(item.type),
    value: item.count,
  }));

  if (chartData.length === 0) {
    return <div className="flex items-center justify-center h-64 text-gray-400 text-sm">No data available</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={3}
          dataKey="value"
        >
          {chartData.map((_, index) => (
            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '13px' }}
        />
        <Legend
          verticalAlign="bottom"
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: '12px', paddingTop: '16px' }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
