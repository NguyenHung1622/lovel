import { useCallback, useState } from "react";
import { Upload, FileUp, Globe, Lock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface FileUploadZoneProps {
  onUploadComplete: () => void;
}

export const FileUploadZone = ({ onUploadComplete }: FileUploadZoneProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isPublic, setIsPublic] = useState(true);
  const { toast } = useToast();

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const uploadFile = async (file: File) => {
    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("Bạn cần đăng nhập để tải file lên");
      }

      const filePath = `${Date.now()}-${file.name}`;
      
      // Upload file to storage
      const { error: uploadError } = await supabase.storage
        .from("shared-files")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      setUploadProgress(50);

      // Save metadata to database
      const { error: dbError } = await supabase.from("shared_files").insert({
        filename: file.name,
        file_size: file.size,
        file_path: filePath,
        mime_type: file.type,
        user_id: user.id,
        is_public: isPublic,
      });

      if (dbError) throw dbError;

      setUploadProgress(100);

      toast({
        title: "Upload thành công!",
        description: `${file.name} đã được tải lên.`,
      });

      onUploadComplete();
    } catch (error) {
      console.error("Upload error:", error);
      toast({
        title: "Lỗi upload",
        description: "Không thể tải file lên. Vui lòng thử lại.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const files = Array.from(e.dataTransfer.files);
      if (files.length === 0) return;

      for (const file of files) {
        await uploadFile(file);
      }
    },
    [onUploadComplete]
  );

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;

      for (const file of files) {
        await uploadFile(file);
      }

      e.target.value = "";
    },
    [onUploadComplete]
  );

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`
        relative border-2 border-dashed rounded-xl p-12 text-center transition-all duration-300
        ${isDragging 
          ? "border-primary bg-primary/5 shadow-glow scale-[1.02]" 
          : "border-border bg-card hover:border-primary/50 hover:bg-card/80"
        }
        ${isUploading ? "pointer-events-none opacity-60" : "cursor-pointer"}
      `}
    >
      <input
        type="file"
        multiple
        onChange={handleFileSelect}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        disabled={isUploading}
      />
      
      <div className="flex flex-col items-center gap-4">
        <div className={`
          p-4 rounded-full bg-gradient-primary text-primary-foreground
          transform transition-transform duration-300
          ${isDragging ? "scale-110 rotate-12" : ""}
        `}>
          {isUploading ? (
            <FileUp className="w-12 h-12 animate-pulse" />
          ) : (
            <Upload className="w-12 h-12" />
          )}
        </div>
        
        <div className="text-center">
          <h3 className="text-xl font-semibold mb-2 text-foreground">
            {isUploading ? "Đang tải lên..." : "Kéo thả file vào đây"}
          </h3>
          <p className="text-muted-foreground">
            hoặc nhấp để chọn file từ máy tính
          </p>
        </div>

        <div className="flex items-center gap-3 bg-card/50 px-4 py-2 rounded-lg border border-border">
          {isPublic ? (
            <Globe className="w-4 h-4 text-primary" />
          ) : (
            <Lock className="w-4 h-4 text-primary" />
          )}
          <Label htmlFor="public-toggle" className="cursor-pointer">
            {isPublic ? "File công khai" : "File riêng tư"}
          </Label>
          <Switch
            id="public-toggle"
            checked={isPublic}
            onCheckedChange={setIsPublic}
            disabled={isUploading}
          />
        </div>

        {isUploading && (
          <div className="w-full max-w-xs">
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-primary transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
