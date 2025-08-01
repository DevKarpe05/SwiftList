import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const copyExamples = [
  {
    product: "iPhone 13 Pro 128GB",
    old: "iPhone 13 Pro 128GB in very good condition. Camera works fine. Battery good. Some scratches.",
    new: "Selling my iPhone 13 Pro 128GB in very good condition. Shows minimal wear from normal use. Pro camera system works perfectly, battery health is at 98%. Upgrading to newer model. Feel free to message with any questions.",
    category: "Electronics"
  },
  {
    product: "MacBook Air M1",
    old: "Apple MacBook Air M1 2020 in good condition. 8GB RAM, 256GB storage. Works well with minor wear. Selling due to upgrade.",
    new: "Looking to sell my MacBook Air M1. It's been great but I've upgraded. Has some minor wear but works perfectly. Specs: 8GB RAM, 256GB storage - smooth performance for work and personal use. Happy to provide more details if needed.",
    category: "Laptops"
  },
  {
    product: "Royal Enfield Classic 350",
    old: "Royal Enfield Classic 350 2019 model. Well maintained. 15000 km. Good condition.",
    new: "Selling my Royal Enfield Classic 350 (2019) in good condition. 15K km, well-maintained with service history. Classic thumping sound, runs well. Relocating for work so need to sell. Contact me if you're interested.",
    category: "Vehicles"
  },
  {
    product: "Yamaha FG800 Guitar",
    old: "Yamaha FG800 acoustic guitar for sale. Good condition with minor wear. Sounds good.",
    new: "Selling my Yamaha FG800 acoustic guitar in good condition. Shows some minor wear but plays beautifully. Rich, warm tone that's great for all skill levels. Moving abroad and can't take it with me. Open to reasonable offers.",
    category: "Music"
  }
];

export default function CopyExamples() {
  return (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold text-slate-900 mb-2">
          Before vs After: Natural Copy-Writing
        </h2>
        <p className="text-slate-600">
          See how FlipBot transforms robotic descriptions into natural, human-friendly copy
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
                  <span className="text-green-600 font-medium">✅ AFTER (Natural & Human)</span>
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
              <h4 className="font-medium text-blue-900 mb-2">Natural Language</h4>
              <ul className="text-blue-700 space-y-1">
                <li>• First-person language ("my", "I'm selling")</li>
                <li>• Conversational tone without being pushy</li>
                <li>• Genuine, honest descriptions</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium text-blue-900 mb-2">Better Information</h4>
              <ul className="text-blue-700 space-y-1">
                <li>• Clear condition descriptions</li>
                <li>• Genuine selling reasons ("upgrading", "moving")</li>
                <li>• Helpful specs in natural language</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}