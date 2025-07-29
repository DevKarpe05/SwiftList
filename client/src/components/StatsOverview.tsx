import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, CheckCircle, Clock, IndianRupee } from "lucide-react";

interface Stats {
  totalListings: number;
  activeListings: number;
  pendingListings: number;
  totalValue: number;
}

export default function StatsOverview() {
  const { data: stats, isLoading } = useQuery<Stats>({
    queryKey: ['/api/stats'],
    retry: false,
  });

  const formatCurrency = (amount: number) => {
    if (amount >= 100000) {
      return `₹${(amount / 100000).toFixed(1)}L`;
    }
    return `₹${amount.toLocaleString()}`;
  };

  const statCards = [
    {
      title: "Total Listings",
      value: stats?.totalListings || 0,
      icon: TrendingUp,
      color: "blue",
      bgColor: "bg-blue-100",
      iconColor: "text-blue-600",
    },
    {
      title: "Active Posts",
      value: stats?.activeListings || 0,
      icon: CheckCircle,
      color: "emerald",
      bgColor: "bg-emerald-100",
      iconColor: "text-emerald-600",
    },
    {
      title: "Pending",
      value: stats?.pendingListings || 0,
      icon: Clock,
      color: "amber",
      bgColor: "bg-amber-100",
      iconColor: "text-amber-600",
    },
    {
      title: "Total Value",
      value: formatCurrency(stats?.totalValue || 0),
      icon: IndianRupee,
      color: "purple",
      bgColor: "bg-purple-100",
      iconColor: "text-purple-600",
      iscurrency: true,
    },
  ];

  return (
    <section id="stats-section" className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
      {statCards.map((stat, index) => (
        <Card key={index} className="border-slate-200 hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3">
              <div className={`w-10 h-10 ${stat.bgColor} rounded-lg flex items-center justify-center`}>
                <stat.icon className={`w-5 h-5 ${stat.iconColor}`} />
              </div>
              <div>
                <div className="text-2xl font-bold text-slate-900">
                  {isLoading ? (
                    <div className="w-12 h-6 bg-slate-200 rounded animate-pulse"></div>
                  ) : (
                    stat.value
                  )}
                </div>
                <div className="text-sm text-slate-500">{stat.title}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
