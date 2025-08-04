import FormData from 'form-data';
import fs from 'fs';
import path from 'path';
import axios from 'axios';

export interface UpscaleOptions {
  targetWidth: number;
  targetHeight: number;
}

export interface RemoveBackgroundOptions {
  transparencyHandling?: 'return_input_if_non_opaque' | 'discard_alpha_layer';
}

export class ClipDropService {
  private apiKey: string;
  private baseUrl = 'https://clipdrop-api.co';

  constructor() {
    this.apiKey = process.env.CLIPDROP_API_KEY || '';
    if (!this.apiKey) {
      throw new Error('CLIPDROP_API_KEY environment variable is required');
    }
  }

  /**
   * Upscale an image using ClipDrop API
   */
  async upscaleImage(imagePath: string, options: UpscaleOptions): Promise<Buffer> {
    const { targetWidth, targetHeight } = options;

    // Validate dimensions
    if (targetWidth < 1 || targetWidth > 4096 || targetHeight < 1 || targetHeight > 4096) {
      throw new Error('Target dimensions must be between 1 and 4096 pixels');
    }

    const formData = new FormData();
    formData.append('image_file', fs.createReadStream(imagePath));
    formData.append('target_width', targetWidth.toString());
    formData.append('target_height', targetHeight.toString());

    try {
      const response = await axios.post(`${this.baseUrl}/image-upscaling/v1/upscale`, formData, {
        headers: {
          'x-api-key': this.apiKey,
          ...formData.getHeaders(),
        },
        responseType: 'arraybuffer',
      });

      console.log('✅ Image upscaled successfully');
      
      // Log remaining credits if available
      const remainingCredits = response.headers['x-remaining-credits'];
      const creditsConsumed = response.headers['x-credits-consumed'];
      if (remainingCredits) {
        console.log(`📊 ClipDrop credits - Remaining: ${remainingCredits}, Consumed: ${creditsConsumed}`);
      }

      return Buffer.from(response.data);
    } catch (error) {
      console.error('❌ ClipDrop upscaling error:', error);
      throw error;
    }
  }

  /**
   * Remove background from an image using ClipDrop API
   */
  async removeBackground(
    imagePath: string, 
    options: RemoveBackgroundOptions = {}
  ): Promise<Buffer> {
    const { transparencyHandling = 'return_input_if_non_opaque' } = options;

    const formData = new FormData();
    formData.append('image_file', fs.createReadStream(imagePath));
    formData.append('transparency_handling', transparencyHandling);

    try {
      const response = await axios.post(`${this.baseUrl}/remove-background/v1`, formData, {
        headers: {
          'x-api-key': this.apiKey,
          ...formData.getHeaders(),
        },
        responseType: 'arraybuffer',
      });

      console.log('✅ Background removed successfully');
      
      // Log remaining credits if available
      const remainingCredits = response.headers['x-remaining-credits'];
      const creditsConsumed = response.headers['x-credits-consumed'];
      if (remainingCredits) {
        console.log(`📊 ClipDrop credits - Remaining: ${remainingCredits}, Consumed: ${creditsConsumed}`);
      }

      return Buffer.from(response.data);
    } catch (error) {
      console.error('❌ ClipDrop background removal error:', error);
      throw error;
    }
  }

  /**
   * Get optimal upscale dimensions based on original image size
   */
  getOptimalUpscaleDimensions(originalWidth: number, originalHeight: number): UpscaleOptions {
    const maxDimension = 4096;
    const scaleFactor = 2; // Default 2x upscale
    
    let targetWidth = originalWidth * scaleFactor;
    let targetHeight = originalHeight * scaleFactor;
    
    // If either dimension exceeds the maximum, scale down proportionally
    if (targetWidth > maxDimension || targetHeight > maxDimension) {
      const ratio = Math.min(maxDimension / targetWidth, maxDimension / targetHeight);
      targetWidth = Math.floor(targetWidth * ratio);
      targetHeight = Math.floor(targetHeight * ratio);
    }
    
    return { targetWidth, targetHeight };
  }

  /**
   * Save enhanced image to uploads directory
   */
  async saveEnhancedImage(imageBuffer: Buffer, originalFilename: string, enhancement: string): Promise<string> {
    const uploadsDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const ext = path.extname(originalFilename);
    const name = path.basename(originalFilename, ext);
    const timestamp = Date.now();
    const enhancedFilename = `${name}_${enhancement}_${timestamp}${ext}`;
    const enhancedPath = path.join(uploadsDir, enhancedFilename);

    fs.writeFileSync(enhancedPath, imageBuffer);
    return enhancedFilename;
  }
}