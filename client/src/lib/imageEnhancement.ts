interface EnhancementOptions {
  upscale?: boolean;
  removeBackground?: boolean;
  targetWidth?: number;
  targetHeight?: number;
}

interface EnhancementResult {
  success: boolean;
  enhancedImage?: string;
  originalImage?: string;
  message?: string;
  error?: string;
}

export class ImageEnhancementService {
  
  /**
   * Enhance a single image file with the given options
   */
  static async enhanceImage(file: File, options: EnhancementOptions = {}): Promise<EnhancementResult> {
    const { upscale = true, removeBackground = false, targetWidth = 2048, targetHeight = 2048 } = options;
    
    try {
      const formData = new FormData();
      formData.append('image', file);
      
      if (upscale && !removeBackground) {
        // Only upscale
        formData.append('targetWidth', targetWidth.toString());
        formData.append('targetHeight', targetHeight.toString());
        
        const response = await fetch('/api/enhance/upscale', {
          method: 'POST',
          body: formData,
        });
        
        const result = await response.json();
        return {
          success: result.success,
          enhancedImage: result.enhancedImage,
          originalImage: result.originalImage,
          message: result.message,
          error: result.success ? undefined : result.message,
        };
      } else if (removeBackground && !upscale) {
        // Only remove background
        formData.append('transparencyHandling', 'return_input_if_non_opaque');
        
        const response = await fetch('/api/enhance/remove-background', {
          method: 'POST',
          body: formData,
        });
        
        const result = await response.json();
        return {
          success: result.success,
          enhancedImage: result.enhancedImage,
          originalImage: result.originalImage,
          message: result.message,
          error: result.success ? undefined : result.message,
        };
      } else if (upscale && removeBackground) {
        // Combined enhancement
        formData.append('targetWidth', targetWidth.toString());
        formData.append('targetHeight', targetHeight.toString());
        formData.append('removeBackground', 'true');
        
        const response = await fetch('/api/enhance/combo', {
          method: 'POST',
          body: formData,
        });
        
        const result = await response.json();
        return {
          success: result.success,
          enhancedImage: result.enhancedImage,
          originalImage: result.originalImage,
          message: result.message,
          error: result.success ? undefined : result.message,
        };
      } else {
        // No enhancement requested
        return {
          success: true,
          message: 'No enhancement applied',
        };
      }
    } catch (error) {
      console.error('Image enhancement error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Enhancement failed',
      };
    }
  }

  /**
   * Get optimal dimensions for upscaling based on original image
   */
  static getOptimalDimensions(originalWidth: number, originalHeight: number): { width: number; height: number } {
    const maxDimension = 2048; // Keep reasonable for listings
    const scaleFactor = 2;
    
    let targetWidth = originalWidth * scaleFactor;
    let targetHeight = originalHeight * scaleFactor;
    
    // Scale down if too large
    if (targetWidth > maxDimension || targetHeight > maxDimension) {
      const ratio = Math.min(maxDimension / targetWidth, maxDimension / targetHeight);
      targetWidth = Math.floor(targetWidth * ratio);
      targetHeight = Math.floor(targetHeight * ratio);
    }
    
    return { width: targetWidth, height: targetHeight };
  }

  /**
   * Convert enhanced image URL to File object for further processing
   */
  static async urlToFile(url: string, filename: string): Promise<File> {
    const response = await fetch(url);
    const blob = await response.blob();
    return new File([blob], filename, { type: blob.type });
  }

  /**
   * Get image dimensions from file
   */
  static async getImageDimensions(file: File): Promise<{ width: number; height: number }> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.src = URL.createObjectURL(file);
    });
  }
}