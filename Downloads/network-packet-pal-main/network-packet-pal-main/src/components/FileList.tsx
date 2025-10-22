import { useEffect, useState } from "react";
import { Download, Trash2, File, FileText, FileImage, FileVideo, FileAudio, Globe, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface SharedFile {
  id: string;
  filename: string;
  file_size: number;
  file_path: string;
  mime_type: string | null;
  uploaded_at: string;
  user_id: string | null;
  is_public: boolean;
  profiles: {
    display_name: string | null;
    email: string;
  } | null;
}

interface FileListProps {
  refreshTrigger: number;
}

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
};

const getFileIcon = (mimeType: string | null) => {
  if (!mimeType) return <File className="w-6 h-6" />;
  
  if (mimeType.startsWith("image/")) return <FileImage className="w-6 h-6" />;
  if (mimeType.startsWith("video/")) return <FileVideo className="w-6 h-6" />;
  if (mimeType.startsWith("audio/")) return <FileAudio className="w-6 h-6" />;
  if (mimeType.includes("text") || mimeType.includes("document")) return <FileText className="w-6 h-6" />;
  
  return <File className="w-6 h-6" />;
};

export const FileList = ({ refreshTrigger }: FileListProps) => {
  const [files, setFiles] = useState<SharedFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setCurrentUserId(user?.id || null);
    });
  }, []);

  const fetchFiles = async () => {
    try {
      const { data, error } = await supabase
        .from("shared_files")
        .select(`
          *,
          profiles (
            display_name,
            email
          )
        `)
        .order("uploaded_at", { ascending: false });

      if (error) throw error;
      setFiles(data || []);
    } catch (error) {
      console.error("Error fetching files:", error);
      toast({
        title: "Lỗi tải danh sách",
        description: "Không thể tải danh sách file.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, [refreshTrigger]);

  const handleDownload = async (file: SharedFile) => {
    try {
      const { data, error } = await supabase.storage
        .from("shared-files")
        .download(file.file_path);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Tải xuống thành công!",
        description: file.filename,
      });
    } catch (error) {
      console.error("Download error:", error);
      toast({
        title: "Lỗi tải xuống",
        description: "Không thể tải file xuống.",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (file: SharedFile) => {
    try {
      // Delete from storage
      const { error: storageError } = await supabase.storage
        .from("shared-files")
        .remove([file.file_path]);

      if (storageError) throw storageError;

      // Delete from database
      const { error: dbError } = await supabase
        .from("shared_files")
        .delete()
        .eq("id", file.id);

      if (dbError) throw dbError;

      toast({
        title: "Đã xóa",
        description: `${file.filename} đã được xóa.`,
      });

      fetchFiles();
    } catch (error) {
      console.error("Delete error:", error);
      toast({
        title: "Lỗi xóa file",
        description: "Không thể xóa file.",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="p-4 animate-pulse">
            <div className="h-16 bg-muted rounded" />
          </Card>
        ))}
      </div>
    );
  }

  const myFiles = files.filter(f => f.user_id === currentUserId);
  const publicFiles = files.filter(f => f.is_public);

  const renderFileCard = (file: SharedFile) => (
    <Card
      key={file.id}
      className="p-4 hover:shadow-medium transition-all duration-300 hover:scale-[1.01]"
    >
      <div className="flex items-center gap-4">
        <div className="p-3 bg-gradient-primary text-primary-foreground rounded-lg">
          {getFileIcon(file.mime_type)}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="font-semibold truncate text-foreground">
              {file.filename}
            </h4>
            {file.is_public ? (
              <Globe className="w-4 h-4 text-primary flex-shrink-0" />
            ) : (
              <Lock className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {formatFileSize(file.file_size)} • {new Date(file.uploaded_at).toLocaleString('vi-VN')}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Người gửi: {file.profiles?.display_name || file.profiles?.email || "Không rõ"}
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            size="icon"
            variant="outline"
            onClick={() => handleDownload(file)}
            className="hover:bg-primary hover:text-primary-foreground transition-colors"
          >
            <Download className="w-4 h-4" />
          </Button>
          {file.user_id === currentUserId && (
            <Button
              size="icon"
              variant="outline"
              onClick={() => handleDelete(file)}
              className="hover:bg-destructive hover:text-destructive-foreground transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>
    </Card>
  );

  if (files.length === 0) {
    return (
      <Card className="p-12 text-center">
        <p className="text-muted-foreground">Chưa có file nào được tải lên</p>
      </Card>
    );
  }

  return (
    <Tabs defaultValue="all" className="w-full">
      <TabsList className="grid w-full max-w-md grid-cols-2 mb-6">
        <TabsTrigger value="all">
          Tất cả file ({publicFiles.length})
        </TabsTrigger>
        <TabsTrigger value="mine">
          File của tôi ({myFiles.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="all" className="space-y-3">
        {publicFiles.length === 0 ? (
          <Card className="p-12 text-center">
            <p className="text-muted-foreground">Chưa có file công khai nào</p>
          </Card>
        ) : (
          publicFiles.map(renderFileCard)
        )}
      </TabsContent>

      <TabsContent value="mine" className="space-y-3">
        {myFiles.length === 0 ? (
          <Card className="p-12 text-center">
            <p className="text-muted-foreground">Bạn chưa tải lên file nào</p>
          </Card>
        ) : (
          myFiles.map(renderFileCard)
        )}
      </TabsContent>
    </Tabs>
  );
};
