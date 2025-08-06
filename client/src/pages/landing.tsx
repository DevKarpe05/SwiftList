import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sparkles, Upload, Brain, Zap, TrendingUp, Shield, Mail, User } from "lucide-react";
import { SiGoogle } from "react-icons/si";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

export default function Landing() {
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [showLoginForm, setShowLoginForm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: ""
  });
  const [loginData, setLoginData] = useState({
    email: "",
    password: ""
  });
  const { toast } = useToast();

  const handleGoogleLogin = () => {
    window.location.href = "/api/auth/google";
  };

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Registration failed");
      }

      // Registration successful, redirect to app
      window.location.href = "/";
    } catch (error) {
      toast({
        title: "Registration failed",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(loginData),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Login failed");
      }

      // Login successful, redirect to app
      window.location.href = "/";
    } catch (error) {
      toast({
        title: "Login failed",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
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
              <Button variant="outline" onClick={() => setShowLoginForm(true)}>
                Log In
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
              </div>
            </div>

            {/* Right side - Sign up form */}
            <div className="flex justify-center lg:justify-end">
              <Card className="w-full max-w-md shadow-xl border-slate-200">
                <CardHeader className="text-center">
                  <CardTitle className="text-2xl font-bold text-slate-900">
                    {showLoginForm ? "Welcome back" : showEmailForm ? "Create account" : "Sign up for free"}
                  </CardTitle>
                  <p className="text-slate-600">
                    {showLoginForm ? "Log in to your account" : showEmailForm ? "Fill in your details" : "Choose your preferred sign-up method"}
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!showEmailForm && !showLoginForm ? (
                    <>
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
                        onClick={() => setShowEmailForm(true)} 
                        className="w-full h-12 flipbot-gradient"
                        size="lg"
                      >
                        <Mail className="w-5 h-5 mr-2" />
                        Continue with Email
                      </Button>

                      <div className="text-center">
                        <Button 
                          onClick={() => setShowLoginForm(true)} 
                          variant="link" 
                          className="text-sm text-slate-600 hover:text-slate-800"
                        >
                          Already have an account? Log in
                        </Button>
                      </div>
                    </>
                  ) : showLoginForm ? (
                    <form onSubmit={handleEmailLogin} className="space-y-4">
                      <div>
                        <Label htmlFor="loginEmail">Email</Label>
                        <Input
                          id="loginEmail"
                          type="email"
                          required
                          value={loginData.email}
                          onChange={(e) => setLoginData(prev => ({ ...prev, email: e.target.value }))}
                          placeholder="john@example.com"
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor="loginPassword">Password</Label>
                        <Input
                          id="loginPassword"
                          type="password"
                          required
                          value={loginData.password}
                          onChange={(e) => setLoginData(prev => ({ ...prev, password: e.target.value }))}
                          placeholder="Enter your password"
                        />
                      </div>
                      
                      <div className="space-y-3">
                        <Button 
                          type="submit" 
                          className="w-full h-12 flipbot-gradient"
                          size="lg"
                          disabled={isLoading}
                        >
                          {isLoading ? "Logging in..." : "Log In"}
                        </Button>
                        
                        <div className="flex items-center">
                          <Separator className="flex-1" />
                          <span className="px-3 text-slate-500 text-sm">or</span>
                          <Separator className="flex-1" />
                        </div>
                        
                        <Button 
                          type="button"
                          onClick={handleGoogleLogin} 
                          variant="outline" 
                          className="w-full h-12 text-left justify-start border-slate-300 hover:bg-slate-50"
                          size="lg"
                        >
                          <SiGoogle className="w-5 h-5 mr-3 text-red-500" />
                          Continue with Google
                        </Button>
                        
                        <Button 
                          type="button"
                          variant="outline" 
                          className="w-full"
                          onClick={() => {
                            setShowLoginForm(false);
                            setLoginData({ email: "", password: "" });
                          }}
                        >
                          Back to options
                        </Button>
                        
                        <div className="text-center">
                          <Button 
                            onClick={() => {
                              setShowLoginForm(false);
                              setShowEmailForm(true);
                            }} 
                            variant="link" 
                            className="text-sm text-slate-600 hover:text-slate-800"
                          >
                            Don't have an account? Sign up
                          </Button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleEmailSignup} className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label htmlFor="firstName">First Name</Label>
                          <Input
                            id="firstName"
                            type="text"
                            value={formData.firstName}
                            onChange={(e) => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
                            placeholder="John"
                          />
                        </div>
                        <div>
                          <Label htmlFor="lastName">Last Name</Label>
                          <Input
                            id="lastName"
                            type="text"
                            value={formData.lastName}
                            onChange={(e) => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
                            placeholder="Doe"
                          />
                        </div>
                      </div>
                      
                      <div>
                        <Label htmlFor="email">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          required
                          value={formData.email}
                          onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                          placeholder="john@example.com"
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor="password">Password</Label>
                        <Input
                          id="password"
                          type="password"
                          required
                          value={formData.password}
                          onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                          placeholder="At least 6 characters"
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor="confirmPassword">Confirm Password</Label>
                        <Input
                          id="confirmPassword"
                          type="password"
                          required
                          value={formData.confirmPassword}
                          onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                          placeholder="Confirm your password"
                        />
                      </div>
                      
                      <div className="space-y-3">
                        <Button 
                          type="submit" 
                          className="w-full h-12 flipbot-gradient"
                          size="lg"
                          disabled={isLoading}
                        >
                          {isLoading ? "Creating account..." : "Create account"}
                        </Button>
                        
                        <Button 
                          type="button"
                          variant="outline" 
                          className="w-full"
                          onClick={() => {
                            setShowEmailForm(false);
                            setFormData({ firstName: "", lastName: "", email: "", password: "", confirmPassword: "" });
                          }}
                        >
                          Back to options
                        </Button>

                        <div className="text-center">
                          <Button 
                            onClick={() => {
                              setShowEmailForm(false);
                              setShowLoginForm(true);
                            }} 
                            variant="link" 
                            className="text-sm text-slate-600 hover:text-slate-800"
                          >
                            Already have an account? Log in
                          </Button>
                        </div>
                      </div>
                    </form>
                  )}
                  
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
            <Button onClick={() => setShowEmailForm(true)} variant="outline" size="lg" className="text-lg px-8 py-3">
              <Sparkles className="w-5 h-5 mr-2" />
              Create Account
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
          <p className="text-slate-400 mb-4">
            AI-powered resale platform for smarter selling
          </p>
          <div className="text-center">
            <Button 
              variant="link" 
              onClick={() => window.location.href = "/admin-login"}
              className="text-slate-500 hover:text-slate-300 text-sm"
            >
              Admin Login
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
}
