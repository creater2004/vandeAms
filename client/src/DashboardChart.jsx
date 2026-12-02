import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export default function DashboardChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        margin={{ top: 8, right: 6, left: -23, bottom: 0 }}
        barSize={13}
      >
        <CartesianGrid stroke="#f0f0ef" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 13, fill: '#8a8b8b' }}
          axisLine={false}
          tickLine={false}
          interval={0}
        />
        <YAxis
          tick={{ fontSize: 13, fill: '#aaa' }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: '#faf9f6' }}
          contentStyle={{ borderRadius: 10, border: '1px solid #eeece6', fontSize: 15 }}
        />
        <Bar dataKey="completed" name="Completed" fill="#eabd10" radius={[4, 4, 0, 0]} />
        <Bar dataKey="remaining" name="Remaining" fill="#ecebe7" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
