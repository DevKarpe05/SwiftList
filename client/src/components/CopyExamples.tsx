import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const copyExamples = [
  {
    product: "iPhone 13 Pro 128GB",
    old: "iPhone 13 Pro 128GB in very good condition. Camera works fine. Battery good. Some scratches.",
    new: "💎 My pristine iPhone 13 Pro 128GB - barely used and babied! Pro camera system takes stunning photos, battery health is perfect at 98%. Upgrading to 15 Pro so letting this go. Serious buyers only - first to see will buy! WhatsApp for instant response 📞",
    category: "Electronics"
  },
  {
    product: "MacBook Air M1",
    old: "Apple MacBook Air M1 2020 in good condition. 8GB RAM, 256GB storage. Works well with minor wear. Selling due to upgrade.",
    new: "🌟 Selling my trusty MacBook Air M1 - this beauty has been my faithful work companion! Shows minimal wear but still runs like a dream. 8GB RAM + 256GB means lightning-fast performance for everything. Upgrading to Pro model so this gem needs a new home. Won't last long at this price! Cash preferred 📱",
    category: "Laptops"
  },
  {
    product: "Royal Enfield Classic 350",
    old: "Royal Enfield Classic 350 2019 model. Well maintained. 15000 km. Good condition.",
    new: "🏍️ My beloved Royal Enfield Classic 350 (2019) looking for a new rider! 15K km of pure joy, well-maintained with service history. Thumping sound that turns heads everywhere. Genuine reason for sale - relocating for work. Serious bikers only! 💯",
    category: "Vehicles"
  },
  {
    product: "Yamaha FG800 Guitar",
    old: "Yamaha FG800 acoustic guitar for sale. Good condition with minor wear. Sounds good.",
    new: "🎸 Amazing Yamaha FG800 that's been my musical companion! Rich, warm tone perfect for beginners and pros alike. Shows honest character marks but plays beautifully. Moving abroad and can't take it. This won't last long - cash deals preferred! 🔥",
    category: "Music"
  }
];

export default function CopyExamples() {
  return (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold text-slate-900 mb-2">
          Before vs After: Copy-Writing Revolution
        </h2>
        <p className="text-slate-600">
          See how FlipBot transforms robotic descriptions into compelling, human sales copy
        </p>
      </div>

      <div className="grid gap-6">
        {copyExamples.map((example, index) => (
          <Card key={index} className="overflow-hidden">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">{example.product}</CardTitle>
                <Badge variant="outline">{example.category}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Before */}
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-red-600 font-medium">❌ BEFORE (Generic)</span>
                </div>
                <p className="text-slate-700 text-sm leading-relaxed">{example.old}</p>
              </div>

              {/* After */}
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-green-600 font-medium">✅ AFTER (Compelling)</span>
                </div>
                <p className="text-slate-700 text-sm leading-relaxed">{example.new}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-blue-900">Key Improvements</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4 text-sm">
            <div>
              <h4 className="font-medium text-blue-900 mb-2">Emotional Connection</h4>
              <ul className="text-blue-700 space-y-1">
                <li>• Emojis and emotional hooks (🌟, 💎, 🔥)</li>
                <li>• First-person language ("my trusty", "I'm selling")</li>
                <li>• Personal attachment ("been my companion")</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium text-blue-900 mb-2">Sales Psychology</h4>
              <ul className="text-blue-700 space-y-1">
                <li>• Benefits over features ("lightning-fast" vs "8GB")</li>
                <li>• Genuine selling reasons ("upgrading", "moving")</li>
                <li>• Urgency and scarcity ("won't last long")</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}