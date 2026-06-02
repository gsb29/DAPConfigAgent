import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { 
  useListIsds, 
  getListIsdsQueryKey, 
  useGetIsdSummary, 
  getGetIsdSummaryQueryKey, 
  useSyncIsds, 
  useStartConfig, 
  useUpdateFeedFileStatus 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ChevronDown, ChevronRight, RefreshCw, FileText, Play, CheckCircle2, AlertCircle, Clock } from "lucide-react";
import { FeedFileStatusUpdateStatus } from "@workspace/api-client-react/src/generated/api.schemas";

export default function Home() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: summary, isLoading: isLoadingSummary } = useGetIsdSummary();
  const { data: isds, isLoading: isLoadingIsds, error } = useListIsds();
  
  const syncIsds = useSyncIsds();
  const startConfig = useStartConfig();
  const updateStatus = useUpdateFeedFileStatus();

  const [expandedRows, setExpandedRows] = useState<Record<number, boolean>>({});

  const handleSync = () => {
    syncIsds.mutate(undefined, {
      onSuccess: (result) => {
        toast({
          title: "Sync Complete",
          description: result.message || `Imported ${result.imported}, updated ${result.updated} ISDs.`,
        });
        queryClient.invalidateQueries({ queryKey: getListIsdsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetIsdSummaryQueryKey() });
      },
      onError: () => {
        toast({
          title: "Sync Failed",
          description: "There was an error syncing from the inventory sheet.",
          variant: "destructive",
        });
      }
    });
  };

  const handleStartConfig = (isdId: number) => {
    startConfig.mutate({ id: isdId }, {
      onSuccess: (result) => {
        toast({
          title: "Config Triggered",
          description: `Config started for ${result.isdName}`,
        });
      },
      onError: () => {
        toast({
          title: "Config Failed",
          description: "Could not trigger config workflow.",
          variant: "destructive",
        });
      }
    });
  };

  const handleStatusChange = (fileId: number, status: string) => {
    updateStatus.mutate({ 
      id: fileId, 
      data: { status: status as FeedFileStatusUpdateStatus } 
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListIsdsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetIsdSummaryQueryKey() });
        toast({ title: "Status updated" });
      }
    });
  };

  const toggleRow = (id: number) => {
    setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
  };

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-xl font-bold mb-2">Error Loading Data</h2>
        <p className="text-muted-foreground mb-4">Could not load ISD feeds.</p>
        <Button onClick={() => queryClient.invalidateQueries({ queryKey: getListIsdsQueryKey() })}>
          Retry
        </Button>
      </div>
    );
  }

  const isLoading = isLoadingIsds || isLoadingSummary;
  const hasNoData = !isLoading && (!isds || isds.length === 0);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans">
      <header className="border-b border-border/40 bg-card px-6 py-4 sticky top-0 z-10 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 bg-primary rounded-sm flex items-center justify-center">
              <FileText className="h-5 w-5 text-primary-foreground" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">ISD Feed Manager</h1>
          </div>
          <Button 
            onClick={handleSync} 
            disabled={syncIsds.isPending}
            variant="secondary"
            size="sm"
            className="font-mono text-xs uppercase tracking-wider"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-2 ${syncIsds.isPending ? 'animate-spin' : ''}`} />
            Sync Sheet
          </Button>
        </div>

        {summary && (
          <div className="flex items-center gap-6 text-sm font-mono overflow-x-auto pb-1 scrollbar-hide">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground uppercase">ISDs</span>
              <span className="text-foreground font-bold">{summary.total}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground uppercase">Files</span>
              <span className="text-foreground font-bold">{summary.totalFiles}</span>
            </div>
            <div className="h-4 w-px bg-border"></div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground uppercase">Unreviewed</span>
              <span className="text-foreground font-bold">{summary.byStatus.unreviewed}</span>
            </div>
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-[hsl(38,92%,50%)]" />
              <span className="text-[hsl(38,92%,50%)] uppercase">Feedback</span>
              <span className="text-[hsl(38,92%,50%)] font-bold">{summary.byStatus.reviewed_with_feedback}</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[hsl(142,71%,45%)]" />
              <span className="text-[hsl(142,71%,45%)] uppercase">Confirmed</span>
              <span className="text-[hsl(142,71%,45%)] font-bold">{summary.byStatus.reviewed_confirmed}</span>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 p-6">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            <p className="mt-4 text-sm font-mono text-muted-foreground uppercase tracking-widest">Loading Feeds...</p>
          </div>
        ) : hasNoData ? (
          <div className="flex flex-col items-center justify-center py-32 max-w-md mx-auto text-center border border-dashed border-border rounded-lg bg-card/50">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-xl font-bold mb-2">No ISDs Found</h2>
            <p className="text-muted-foreground mb-6">Your inventory is currently empty. Sync from the central sheet to populate the database.</p>
            <Button onClick={handleSync} disabled={syncIsds.isPending}>
              <RefreshCw className={`h-4 w-4 mr-2 ${syncIsds.isPending ? 'animate-spin' : ''}`} />
              Sync from inventory sheet
            </Button>
          </div>
        ) : (
          <div className="border border-border rounded-md bg-card overflow-hidden">
            <div className="grid grid-cols-[1fr_2fr_1fr_auto] gap-4 p-4 border-b border-border bg-muted/30 text-xs font-mono text-muted-foreground uppercase tracking-wider">
              <div>ISD Name</div>
              <div>File Name(s)</div>
              <div>Status</div>
              <div className="text-right w-32">Actions</div>
            </div>
            
            <div className="divide-y divide-border">
              {isds?.map((isd) => {
                const isExpanded = expandedRows[isd.id];
                const unreviewedCount = isd.files.filter(f => f.status === 'unreviewed').length;
                
                return (
                  <div key={isd.id} className="group hover:bg-muted/10 transition-colors">
                    <div 
                      className="grid grid-cols-[1fr_2fr_1fr_auto] gap-4 p-4 items-center cursor-pointer"
                      onClick={() => toggleRow(isd.id)}
                    >
                      <div className="font-bold text-foreground flex items-center gap-2">
                        {isExpanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                        {isd.name}
                      </div>
                      
                      <div className="text-sm font-mono truncate text-muted-foreground group-hover:text-foreground transition-colors">
                        {isExpanded ? (
                          <span className="text-muted-foreground">{isd.files.length} file(s)</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="truncate">{isd.files[0]?.filename || "No files"}</span>
                            {isd.files.length > 1 && (
                              <Badge variant="outline" className="text-[10px] py-0 h-4">+{isd.files.length - 1}</Badge>
                            )}
                          </div>
                        )}
                      </div>
                      
                      <div>
                        {unreviewedCount > 0 ? (
                          <Badge variant="outline" className="bg-muted text-muted-foreground font-mono font-normal">
                            {isd.files.length} files / {unreviewedCount} unreviewed
                          </Badge>
                        ) : isd.files.length > 0 ? (
                          <Badge variant="outline" className="bg-[hsl(142,71%,45%)]/10 text-[hsl(142,71%,45%)] border-[hsl(142,71%,45%)]/20 font-mono font-normal">
                            All reviewed
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground font-mono font-normal">No files</Badge>
                        )}
                      </div>
                      
                      <div className="text-right w-32 flex justify-end" onClick={e => e.stopPropagation()}>
                        <Button 
                          size="sm" 
                          variant="secondary"
                          className="h-8 font-mono text-xs"
                          onClick={() => handleStartConfig(isd.id)}
                          disabled={startConfig.isPending && startConfig.variables?.id === isd.id}
                        >
                          <Play className="h-3 w-3 mr-1" />
                          Start Config
                        </Button>
                      </div>
                    </div>
                    
                    {/* Expanded Content */}
                    {isExpanded && isd.files.length > 0 && (
                      <div className="bg-muted/20 border-t border-border/50 p-4 pl-10 space-y-2">
                        {isd.files.map((file) => (
                          <div key={file.id} className="grid grid-cols-[1fr_2fr_1fr_auto] gap-4 items-center py-2 px-4 bg-background border border-border/50 rounded-sm">
                            <div className="text-xs text-muted-foreground">ID: {file.id}</div>
                            <div className="text-sm font-mono">
                              <a 
                                href={file.fileUrl} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-primary hover:underline"
                              >
                                {file.filename}
                              </a>
                            </div>
                            <div>
                              <Select
                                value={file.status}
                                onValueChange={(val) => handleStatusChange(file.id, val)}
                              >
                                <SelectTrigger className="h-8 text-xs font-mono w-[180px]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="unreviewed">
                                    <div className="flex items-center gap-2">
                                      <Clock className="h-3 w-3 text-muted-foreground" />
                                      Unreviewed
                                    </div>
                                  </SelectItem>
                                  <SelectItem value="reviewed_with_feedback">
                                    <div className="flex items-center gap-2">
                                      <AlertCircle className="h-3 w-3 text-[hsl(38,92%,50%)]" />
                                      Feedback
                                    </div>
                                  </SelectItem>
                                  <SelectItem value="reviewed_confirmed">
                                    <div className="flex items-center gap-2">
                                      <CheckCircle2 className="h-3 w-3 text-[hsl(142,71%,45%)]" />
                                      Confirmed
                                    </div>
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="w-32 flex justify-end">
                              {file.status === 'unreviewed' && <Badge variant="secondary" className="font-mono font-normal">Pending</Badge>}
                              {file.status === 'reviewed_with_feedback' && <Badge className="bg-[hsl(38,92%,50%)]/20 text-[hsl(38,92%,50%)] hover:bg-[hsl(38,92%,50%)]/30 font-mono font-normal border-transparent">Feedback</Badge>}
                              {file.status === 'reviewed_confirmed' && <Badge className="bg-[hsl(142,71%,45%)]/20 text-[hsl(142,71%,45%)] hover:bg-[hsl(142,71%,45%)]/30 font-mono font-normal border-transparent">Confirmed</Badge>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
