import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Sparkles, Upload, Brain, Zap, TrendingUp, Shield } from "lucide-react";
import { SiGoogle } from "react-icons/si";

export default function Landing() {
  const handleGoogleLogin = () => {
    window.location.href = "/api/auth/google";
  };

  const handleReplitLogin = () => {
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Navigation */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 flipbot-gradient rounded-lg flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="text-xl font-bold text-slate-900">FlipBot</span>
            </div>
            <div className="flex items-center space-x-4">
              <Button variant="outline" size="sm">
                Watch Demo
              </Button>
              <Button onClick={handleGoogleLogin} className="flipbot-gradient">
                Sign Up Free
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section with Sign Up */}
      <section className="pt-20 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left side - Hero content */}
            <div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 mb-6">
                Turn Your Photos Into{" "}
                <span className="bg-gradient-to-r from-purple-600 to-pink-500 bg-clip-text text-transparent">
                  Profitable Listings
                </span>
              </h1>
              <p className="text-xl text-slate-600 mb-8 leading-relaxed">
                Upload a product photo and let our AI generate optimized titles, descriptions, 
                and pricing for OLX, Quikr and Facebook Marketplace. Start selling smarter, not harder.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Button onClick={handleGoogleLogin} size="lg" className="flipbot-gradient text-lg px-8 py-3">
                  <Upload className="w-5 h-5 mr-2" />
                  Get Started Free
                </Button>
                <Button variant="outline" size="lg" className="text-lg px-8 py-3">
                  Watch Demo
                </Button>
              </div>
            </div>

            {/* Right side - Sign up form */}
            <div className="flex justify-center lg:justify-end">
              <Card className="w-full max-w-md shadow-xl border-slate-200">
                <CardHeader className="text-center">
                  <CardTitle className="text-2xl font-bold text-slate-900">
                    Sign up for free
                  </CardTitle>
                  <p className="text-slate-600">
                    Join thousands of sellers already using FlipBot
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button 
                    onClick={handleGoogleLogin} 
                    variant="outline" 
                    className="w-full h-12 text-left justify-start border-slate-300 hover:bg-slate-50"
                    size="lg"
                  >
                    <SiGoogle className="w-5 h-5 mr-3 text-red-500" />
                    Continue with Google
                  </Button>
                  
                  <div className="flex items-center">
                    <Separator className="flex-1" />
                    <span className="px-3 text-slate-500 text-sm">or</span>
                    <Separator className="flex-1" />
                  </div>
                  
                  <Button 
                    onClick={handleReplitLogin} 
                    className="w-full h-12 flipbot-gradient"
                    size="lg"
                  >
                    <Sparkles className="w-5 h-5 mr-2" />
                    Continue with Replit
                  </Button>
                  
                  <p className="text-xs text-slate-500 text-center mt-4">
                    By signing up, you agree to our Terms of Service and Privacy Policy
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-900 mb-4">
              Why Choose FlipBot?
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              Our AI-powered platform makes reselling effortless with intelligent automation 
              and marketplace optimization.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            <Card className="border-slate-200 hover:shadow-lg transition-shadow">
              <CardContent className="pt-6">
                <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                  <Brain className="w-6 h-6 text-purple-600" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-2">
                  AI-Powered Analysis
                </h3>
                <p className="text-slate-600">
                  Advanced computer vision identifies your products and generates compelling 
                  titles and descriptions automatically.
                </p>
              </CardContent>
            </Card>

            <Card className="border-slate-200 hover:shadow-lg transition-shadow">
              <CardContent className="pt-6">
                <div className="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center mb-4">
                  <Zap className="w-6 h-6 text-emerald-600" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-2">
                  Instant Pricing
                </h3>
                <p className="text-slate-600">
                  Get accurate market-based pricing suggestions to maximize your profits 
                  while staying competitive.
                </p>
              </CardContent>
            </Card>

            <Card className="border-slate-200 hover:shadow-lg transition-shadow">
              <CardContent className="pt-6">
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                  <TrendingUp className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-2">
                  Multi-Platform Posting
                </h3>
                <p className="text-slate-600">
                  Automatically post to OLX and Quikr with optimized content for 
                  each platform's requirements.
                </p>
              </CardContent>
            </Card>

            <Card className="border-slate-200 hover:shadow-lg transition-shadow">
              <CardContent className="pt-6">
                <div className="w-12 h-12 bg-pink-100 rounded-lg flex items-center justify-center mb-4">
                  <Shield className="w-6 h-6 text-pink-600" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-2">
                  Verified Listings
                </h3>
                <p className="text-slate-600">
                  Our AI confidence scoring helps buyers trust your listings with 
                  FlipBot verification badges.
                </p>
              </CardContent>
            </Card>

            <Card className="border-slate-200 hover:shadow-lg transition-shadow">
              <CardContent className="pt-6">
                <div className="w-12 h-12 bg-amber-100 rounded-lg flex items-center justify-center mb-4">
                  <Upload className="w-6 h-6 text-amber-600" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-2">
                  Simple Upload
                </h3>
                <p className="text-slate-600">
                  Just drag and drop your product photos. Our system handles 
                  the rest automatically.
                </p>
              </CardContent>
            </Card>

            <Card className="border-slate-200 hover:shadow-lg transition-shadow">
              <CardContent className="pt-6">
                <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mb-4">
                  <TrendingUp className="w-6 h-6 text-indigo-600" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-2">
                  Performance Analytics
                </h3>
                <p className="text-slate-600">
                  Track your listing performance with detailed analytics and 
                  optimize for better sales.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-slate-900 mb-4">
            Ready to Transform Your Reselling Game?
          </h2>
          <p className="text-lg text-slate-600 mb-8">
            Join thousands of sellers who are already using FlipBot to create 
            better listings and increase their sales.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button onClick={handleGoogleLogin} size="lg" className="flipbot-gradient text-lg px-8 py-3">
              <SiGoogle className="w-5 h-5 mr-2 text-white" />
              Start with Google
            </Button>
            <Button onClick={handleReplitLogin} variant="outline" size="lg" className="text-lg px-8 py-3">
              <Sparkles className="w-5 h-5 mr-2" />
              Start with Replit
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <div className="w-8 h-8 flipbot-gradient rounded-lg flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="text-xl font-bold">FlipBot</span>
          </div>
          <p className="text-slate-400">
            AI-powered resale platform for smarter selling
          </p>
        </div>
      </footer>
    </div>
  );
}
