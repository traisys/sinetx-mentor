import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  MenuItem,
  Select,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography
} from '@mui/material';
import SendOutlinedIcon from '@mui/icons-material/SendOutlined';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DeleteSweepOutlinedIcon from '@mui/icons-material/DeleteSweepOutlined';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import RefreshIcon from '@mui/icons-material/Refresh';
import TravelExploreOutlinedIcon from '@mui/icons-material/TravelExploreOutlined';
import { useI18n } from '../../renderer/i18n';
import { formatBytes } from '../../shared/format';
import { VALID_HTTP_METHODS } from '../../shared/httpParsers';
import type {
  ApiHistoryRecord,
  ApiResponseResult,
  HttpHeaderEntry,
  HttpMethod,
  LocalProxyEntry,
  LocalProxyStatus,
  PcapHttpExtractionResult
} from '../../shared/httpTypes';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

function statusColor(code: number | null): 'success' | 'info' | 'warning' | 'error' | 'default' {
  if (code === null) return 'default';
  if (code >= 200 && code < 300) return 'success';
  if (code >= 300 && code < 400) return 'info';
  if (code >= 400 && code < 500) return 'warning';
  return 'error';
}

export function HttpAnalyzerView() {
  const { t } = useI18n();
  const api = typeof window !== 'undefined' ? window.bava : undefined;

  const [mainTab, setMainTab] = useState(0);

  // Tab 0: API Client state
  const [method, setMethod] = useState<HttpMethod>('GET');
  const [url, setUrl] = useState('https://httpbin.org/get');
  const [graphqlMode, setGraphqlMode] = useState(false);
  const [headers, setHeaders] = useState<HttpHeaderEntry[]>([
    { name: 'Accept', value: 'application/json' }
  ]);
  const [body, setBody] = useState('');
  const [graphqlVars, setGraphqlVars] = useState('');
  const [sending, setSending] = useState(false);
  const [response, setResponse] = useState<ApiResponseResult | null>(null);
  const [resTab, setResTab] = useState(0);
  const [history, setHistory] = useState<ApiHistoryRecord[]>([]);
  const [clientError, setClientError] = useState<string | null>(null);

  // Tab 1: PCAP HTTP / TLS extraction state
  const [pcapLoading, setPcapLoading] = useState(false);
  const [pcapResult, setPcapResult] = useState<PcapHttpExtractionResult | null>(null);

  // Tab 2: Local Proxy state
  const [proxyPortInput, setProxyPortInput] = useState('8888');
  const [proxyStatus, setProxyStatus] = useState<LocalProxyStatus | null>(null);
  const [proxyBusy, setProxyBusy] = useState(false);
  const [proxyError, setProxyError] = useState<string | null>(null);
  const [selectedProxyEntry, setSelectedProxyEntry] = useState<LocalProxyEntry | null>(null);

  const loadHistory = useCallback(async () => {
    if (!api) return;
    try {
      setHistory(await api.listApiHistory());
    } catch {
      // ignore transient error
    }
  }, [api]);

  const refreshProxyStatus = useCallback(async () => {
    if (!api) return;
    try {
      setProxyStatus(await api.getLocalProxyStatus());
    } catch {
      // ignore
    }
  }, [api]);

  useEffect(() => {
    void loadHistory();
    void refreshProxyStatus();
  }, [loadHistory, refreshProxyStatus]);

  useEffect(() => {
    if (!api || !proxyStatus?.running || mainTab !== 2) return undefined;
    const timer = setInterval(() => {
      void refreshProxyStatus();
    }, 2000);
    return () => clearInterval(timer);
  }, [api, mainTab, proxyStatus?.running, refreshProxyStatus]);

  const handleSendRequest = async () => {
    if (!api) return;
    setSending(true);
    setClientError(null);
    try {
      const res = await api.sendApiRequest({
        method: graphqlMode ? 'POST' : method,
        url: url.trim(),
        headers: headers.filter((h) => h.name.trim().length > 0),
        body,
        graphqlMode,
        graphqlVariables: graphqlVars
      });
      setResponse(res);
      setResTab(0);
      await loadHistory();
    } catch (err) {
      setClientError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  };

  const handleClearHistory = async () => {
    if (!api) return;
    try {
      await api.clearApiHistory();
      setHistory([]);
    } catch (err) {
      setClientError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleLoadFromHistory = (item: ApiHistoryRecord) => {
    setMethod(item.method);
    setUrl(item.url);
    setGraphqlMode(false);
    setHeaders(item.requestHeaders.length > 0 ? item.requestHeaders : [{ name: 'Accept', value: 'application/json' }]);
    setBody(item.requestBodyPreview);
  };

  const handleExtractPcap = async () => {
    if (!api) return;
    setPcapLoading(true);
    try {
      setPcapResult(await api.extractHttpFromPcap());
    } catch (err) {
      setPcapResult({
        ok: false,
        sourceFile: null,
        httpEntries: [],
        tlsEntries: [],
        error: err instanceof Error ? err.message : String(err)
      });
    } finally {
      setPcapLoading(false);
    }
  };

  const handleToggleProxy = async () => {
    if (!api) return;
    setProxyBusy(true);
    setProxyError(null);
    try {
      if (proxyStatus?.running) {
        setProxyStatus(await api.stopLocalProxy());
      } else {
        const parsedPort = Number.parseInt(proxyPortInput.trim(), 10);
        setProxyStatus(await api.startLocalProxy(parsedPort));
      }
    } catch (err) {
      setProxyError(err instanceof Error ? err.message : String(err));
    } finally {
      setProxyBusy(false);
    }
  };

  const handleClearProxy = async () => {
    if (!api) return;
    try {
      setProxyStatus(await api.clearLocalProxyEntries());
      setSelectedProxyEntry(null);
    } catch (err) {
      setProxyError(err instanceof Error ? err.message : String(err));
    }
  };

  const displayPort = proxyStatus?.port ?? (Number.parseInt(proxyPortInput, 10) || 8888);

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h6">{t('http.title')}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t('http.subtitle')}
        </Typography>
      </Box>

      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tabs value={mainTab} onChange={(_e, next: number) => setMainTab(next)} variant="scrollable">
            <Tab label={t('http.tab.client')} />
            <Tab label={t('http.tab.pcap')} />
            <Tab label={t('http.tab.proxy')} />
          </Tabs>
        </Box>
      </Card>

      {/* TAB 0: API CLIENT */}
      {mainTab === 0 && (
        <Stack spacing={2}>
          {clientError && (
            <Alert severity="error" onClose={() => setClientError(null)}>
              {clientError}
            </Alert>
          )}

          {/* Request Builder */}
          <Card>
            <CardContent>
              <Stack spacing={1.5}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }}>
                  <FormControl size="small" sx={{ minWidth: 112 }}>
                    <Select
                      value={graphqlMode ? 'POST' : method}
                      disabled={graphqlMode}
                      onChange={(e) => setMethod(e.target.value as HttpMethod)}
                      sx={{ fontFamily: MONO_FONT, fontWeight: 700 }}
                    >
                      {VALID_HTTP_METHODS.map((m) => (
                        <MenuItem key={m} value={m} sx={{ fontFamily: MONO_FONT }}>
                          {m}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <TextField
                    size="small"
                    fullWidth
                    label={t('http.client.urlLabel')}
                    placeholder={t('http.client.urlPlaceholder')}
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !sending) void handleSendRequest();
                    }}
                    InputProps={{ sx: { fontFamily: MONO_FONT, fontSize: '0.85rem' } }}
                  />

                  <FormControlLabel
                    sx={{ mr: 0, whiteSpace: 'nowrap' }}
                    control={
                      <Switch
                        size="small"
                        checked={graphqlMode}
                        onChange={(_e, checked) => setGraphqlMode(checked)}
                      />
                    }
                    label={<Typography variant="caption">{t('http.client.graphqlMode')}</Typography>}
                  />

                  <Button
                    variant="contained"
                    size="medium"
                    startIcon={sending ? <CircularProgress size={14} color="inherit" /> : <SendOutlinedIcon />}
                    disabled={sending || !url.trim()}
                    onClick={() => void handleSendRequest()}
                    sx={{ minWidth: 115 }}
                  >
                    {sending ? t('http.client.sending') : t('http.client.send')}
                  </Button>
                </Stack>

                <Divider />

                {/* Request Headers */}
                <Box>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      {t('http.client.headersHeading')}
                    </Typography>
                    <Button
                      size="small"
                      startIcon={<AddIcon fontSize="small" />}
                      onClick={() => setHeaders((prev) => [...prev, { name: '', value: '' }])}
                    >
                      {t('http.client.addHeader')}
                    </Button>
                  </Stack>
                  <Stack spacing={0.75}>
                    {headers.map((h, idx) => (
                      <Stack key={idx} direction="row" spacing={1} alignItems="center">
                        <TextField
                          size="small"
                          placeholder={t('http.client.headerName')}
                          value={h.name}
                          onChange={(e) =>
                            setHeaders((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                            )
                          }
                          sx={{ width: 220 }}
                          InputProps={{ sx: { fontFamily: MONO_FONT, fontSize: '0.8rem' } }}
                        />
                        <TextField
                          size="small"
                          fullWidth
                          placeholder={t('http.client.headerValue')}
                          value={h.value}
                          onChange={(e) =>
                            setHeaders((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item))
                            )
                          }
                          InputProps={{ sx: { fontFamily: MONO_FONT, fontSize: '0.8rem' } }}
                        />
                        <IconButton
                          size="small"
                          onClick={() => setHeaders((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    ))}
                  </Stack>
                </Box>

                {/* Request Body / GraphQL */}
                {(graphqlMode || (method !== 'GET' && method !== 'HEAD')) && (
                  <Stack spacing={1}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      {graphqlMode ? t('http.client.graphqlQuery') : t('http.client.bodyHeading')}
                    </Typography>
                    <TextField
                      size="small"
                      multiline
                      minRows={3}
                      maxRows={8}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder={graphqlMode ? 'query { viewer { login } }' : '{"key": "value"}'}
                      InputProps={{ sx: { fontFamily: MONO_FONT, fontSize: '0.8rem' } }}
                    />
                    {graphqlMode && (
                      <TextField
                        size="small"
                        multiline
                        minRows={2}
                        label={t('http.client.graphqlVars')}
                        value={graphqlVars}
                        onChange={(e) => setGraphqlVars(e.target.value)}
                        placeholder='{"limit": 10}'
                        InputProps={{ sx: { fontFamily: MONO_FONT, fontSize: '0.8rem' } }}
                      />
                    )}
                  </Stack>
                )}
              </Stack>
            </CardContent>
          </Card>

          {/* Response Viewer */}
          <Card>
            <CardContent>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                flexWrap="wrap"
                gap={1}
                sx={{ mb: 1 }}
              >
                <Typography variant="subtitle2">{t('http.client.responseHeading')}</Typography>
                {response && (
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    <Chip
                      size="small"
                      color={response.ok ? statusColor(response.statusCode) : 'error'}
                      label={
                        response.statusCode !== null
                          ? `${response.statusCode} ${response.statusMessage}`
                          : 'ERROR'
                      }
                      sx={{ fontFamily: MONO_FONT, fontWeight: 700 }}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`${response.timing.totalMs} ms`}
                      sx={{ fontFamily: MONO_FONT }}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      label={formatBytes(response.bodyBytes)}
                      sx={{ fontFamily: MONO_FONT }}
                    />
                    {response.tls && (
                      <Chip
                        size="small"
                        color="secondary"
                        variant="outlined"
                        label={`${response.tls.protocol} · ${response.tls.cipher}`}
                        sx={{ fontFamily: MONO_FONT }}
                      />
                    )}
                  </Stack>
                )}
              </Stack>

              {!response ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                  {t('http.client.emptyResponse')}
                </Typography>
              ) : (
                <Box>
                  {response.error && (
                    <Alert severity="error" sx={{ mb: 1.5 }}>
                      {response.error}
                    </Alert>
                  )}
                  {response.truncated && (
                    <Alert severity="warning" sx={{ mb: 1.5 }}>
                      {t('http.client.truncated')}
                    </Alert>
                  )}
                  <Tabs
                    value={resTab}
                    onChange={(_e, next: number) => setResTab(next)}
                    sx={{ borderBottom: 1, borderColor: 'divider', mb: 1.5 }}
                  >
                    <Tab label={t('http.client.resTab.body', { format: response.bodyFormat.toUpperCase() })} />
                    <Tab label={t('http.client.resTab.headers', { count: response.headers.length })} />
                    <Tab label={t('http.client.resTab.tls')} />
                  </Tabs>

                  {resTab === 0 && (
                    <Box
                      component="pre"
                      sx={{
                        m: 0,
                        p: 1.5,
                        borderRadius: 1,
                        bgcolor: 'action.hover',
                        fontFamily: MONO_FONT,
                        fontSize: '0.78rem',
                        maxHeight: 360,
                        overflow: 'auto',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word'
                      }}
                    >
                      {response.body || '—'}
                    </Box>
                  )}

                  {resTab === 1 && (
                    <TableContainer sx={{ maxHeight: 340 }}>
                      <Table size="small">
                        <TableBody>
                          {response.headers.map((h, i) => (
                            <TableRow key={`${h.name}-${i}`}>
                              <TableCell sx={{ fontFamily: MONO_FONT, fontWeight: 700, width: 220 }}>
                                {h.name}
                              </TableCell>
                              <TableCell sx={{ fontFamily: MONO_FONT, wordBreak: 'break-all' }}>
                                {h.value}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}

                  {resTab === 2 && (
                    <Stack spacing={2}>
                      <Box>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }} display="block" gutterBottom>
                          {t('http.client.timingHeading')}
                        </Typography>
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                          <Chip size="small" variant="outlined" sx={{ fontFamily: MONO_FONT }} label={`DNS: ${response.timing.dnsMs ?? '—'} ms`} />
                          <Chip size="small" variant="outlined" sx={{ fontFamily: MONO_FONT }} label={`TCP: ${response.timing.tcpConnectMs ?? '—'} ms`} />
                          <Chip size="small" variant="outlined" sx={{ fontFamily: MONO_FONT }} label={`TLS: ${response.timing.tlsHandshakeMs ?? '—'} ms`} />
                          <Chip size="small" variant="outlined" sx={{ fontFamily: MONO_FONT }} label={`TTFB: ${response.timing.ttfbMs ?? '—'} ms`} />
                          <Chip size="small" color="primary" variant="outlined" sx={{ fontFamily: MONO_FONT }} label={`Total: ${response.timing.totalMs} ms`} />
                        </Stack>
                      </Box>

                      <Divider />

                      <Box>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }} display="block" gutterBottom>
                          {t('http.client.tlsHeading')}
                        </Typography>
                        {!response.tls ? (
                          <Typography variant="body2" color="text.secondary">
                            {t('http.client.noTls')}
                          </Typography>
                        ) : (
                          <Table size="small">
                            <TableBody>
                              <TableRow>
                                <TableCell sx={{ width: 220, color: 'text.secondary' }}>{t('http.client.tlsProtocol')}</TableCell>
                                <TableCell sx={{ fontFamily: MONO_FONT }}>{response.tls.protocol}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell sx={{ color: 'text.secondary' }}>{t('http.client.tlsCipher')}</TableCell>
                                <TableCell sx={{ fontFamily: MONO_FONT }}>{response.tls.cipher}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell sx={{ color: 'text.secondary' }}>{t('http.client.tlsAlpn')}</TableCell>
                                <TableCell sx={{ fontFamily: MONO_FONT }}>{response.tls.alpn ?? '—'}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell sx={{ color: 'text.secondary' }}>{t('http.client.tlsSubject')}</TableCell>
                                <TableCell sx={{ fontFamily: MONO_FONT }}>{response.tls.subjectCn}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell sx={{ color: 'text.secondary' }}>{t('http.client.tlsIssuer')}</TableCell>
                                <TableCell sx={{ fontFamily: MONO_FONT }}>{response.tls.issuerCn}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell sx={{ color: 'text.secondary' }}>
                                  {t('http.client.tlsValidity', { days: response.tls.daysRemaining ?? '—' })}
                                </TableCell>
                                <TableCell sx={{ fontFamily: MONO_FONT }}>
                                  {response.tls.validFrom || '—'} → {response.tls.validTo || '—'}
                                </TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell sx={{ color: 'text.secondary' }}>{t('http.client.tlsAuthorized')}</TableCell>
                                <TableCell>
                                  <Chip
                                    size="small"
                                    color={response.tls.authorized ? 'success' : 'error'}
                                    variant="outlined"
                                    label={response.tls.authorized ? t('http.client.tlsTrusted') : t('http.client.tlsUntrusted')}
                                  />
                                </TableCell>
                              </TableRow>
                            </TableBody>
                          </Table>
                        )}
                      </Box>
                    </Stack>
                  )}
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Request History */}
          <Card>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                <Typography variant="subtitle2">{t('http.history.heading')}</Typography>
                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  startIcon={<DeleteSweepOutlinedIcon fontSize="small" />}
                  disabled={history.length === 0}
                  onClick={() => void handleClearHistory()}
                >
                  {t('http.history.clear')}
                </Button>
              </Stack>
              <Divider sx={{ mb: 1 }} />
              {history.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  {t('http.history.empty')}
                </Typography>
              ) : (
                <TableContainer sx={{ maxHeight: 240 }}>
                  <Table size="small">
                    <TableBody>
                      {history.map((item) => (
                        <TableRow
                          key={item.id}
                          hover
                          onClick={() => handleLoadFromHistory(item)}
                          sx={{ cursor: 'pointer', '& td': { py: 0.6, fontSize: '0.78rem' } }}
                        >
                          <TableCell sx={{ width: 84 }}>
                            <Chip size="small" variant="outlined" label={item.method} sx={{ fontFamily: MONO_FONT, height: 20 }} />
                          </TableCell>
                          <TableCell
                            sx={{
                              fontFamily: MONO_FONT,
                              maxWidth: 420,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis'
                            }}
                          >
                            {item.url}
                          </TableCell>
                          <TableCell sx={{ width: 80 }}>
                            <Chip
                              size="small"
                              color={item.error ? 'error' : statusColor(item.statusCode)}
                              variant="outlined"
                              label={item.statusCode ?? 'ERR'}
                              sx={{ fontFamily: MONO_FONT, height: 20 }}
                            />
                          </TableCell>
                          <TableCell align="right" sx={{ fontFamily: MONO_FONT, width: 90 }}>
                            {item.totalMs} ms
                          </TableCell>
                          <TableCell align="right" sx={{ fontFamily: MONO_FONT, color: 'text.secondary', width: 95 }}>
                            {item.tlsProtocol || 'HTTP'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </CardContent>
          </Card>
        </Stack>
      )}

      {/* TAB 1: CAPTURED PCAP HTTP / TLS */}
      {mainTab === 1 && (
        <Stack spacing={2}>
          <Card>
            <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
                <Button
                  size="small"
                  variant="contained"
                  startIcon={pcapLoading ? <CircularProgress size={14} color="inherit" /> : <TravelExploreOutlinedIcon />}
                  disabled={pcapLoading}
                  onClick={() => void handleExtractPcap()}
                >
                  {pcapLoading ? t('http.pcap.extracting') : t('http.pcap.extract')}
                </Button>
                {pcapResult?.sourceFile && (
                  <Chip
                    size="small"
                    variant="outlined"
                    label={t('http.pcap.sourceFile', { file: pcapResult.sourceFile })}
                    sx={{ fontFamily: MONO_FONT }}
                  />
                )}
              </Stack>
            </CardContent>
          </Card>

          {pcapResult && !pcapResult.ok && pcapResult.error && (
            <Alert severity="info">{pcapResult.error}</Alert>
          )}

          <Card>
            <CardContent>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                {t('http.pcap.httpTitle', { count: pcapResult?.httpEntries.length ?? 0 })}
              </Typography>
              <Divider sx={{ mb: 1 }} />
              <TableContainer sx={{ maxHeight: 280 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                      <TableCell>{t('http.pcap.colFrame')}</TableCell>
                      <TableCell>{t('http.pcap.colTime')}</TableCell>
                      <TableCell>{t('http.pcap.colEndpoints')}</TableCell>
                      <TableCell>{t('http.pcap.colMethodStatus')}</TableCell>
                      <TableCell>{t('http.pcap.colHostUri')}</TableCell>
                      <TableCell>{t('http.pcap.colContentType')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(pcapResult?.httpEntries.length ?? 0) === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} align="center" sx={{ py: 3 }}>
                          <Typography variant="body2" color="text.secondary">
                            {t('http.pcap.emptyHttp')}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      pcapResult!.httpEntries.map((row, idx) => (
                        <TableRow key={`${row.frameNumber}-${idx}`} hover sx={{ '& td': { fontSize: '0.78rem', fontFamily: MONO_FONT } }}>
                          <TableCell>#{row.frameNumber}</TableCell>
                          <TableCell>{row.timestamp}s</TableCell>
                          <TableCell>{`${row.source} → ${row.destination}`}</TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              variant="outlined"
                              color={row.statusCode ? statusColor(row.statusCode) : 'primary'}
                              label={row.statusCode ? `${row.statusCode}` : row.method}
                              sx={{ height: 20, fontFamily: MONO_FONT }}
                            />
                          </TableCell>
                          <TableCell>{`${row.host}${row.uri}` || '—'}</TableCell>
                          <TableCell>{row.contentType || '—'}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                {t('http.pcap.tlsTitle', { count: pcapResult?.tlsEntries.length ?? 0 })}
              </Typography>
              <Divider sx={{ mb: 1 }} />
              <TableContainer sx={{ maxHeight: 280 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                      <TableCell>{t('http.pcap.colFrame')}</TableCell>
                      <TableCell>{t('http.pcap.colTime')}</TableCell>
                      <TableCell>{t('http.pcap.colEndpoints')}</TableCell>
                      <TableCell>{t('http.pcap.colSni')}</TableCell>
                      <TableCell>{t('http.pcap.colTlsVersion')}</TableCell>
                      <TableCell>{t('http.pcap.colAlpn')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(pcapResult?.tlsEntries.length ?? 0) === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} align="center" sx={{ py: 3 }}>
                          <Typography variant="body2" color="text.secondary">
                            {t('http.pcap.emptyTls')}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      pcapResult!.tlsEntries.map((row, idx) => (
                        <TableRow key={`${row.frameNumber}-${idx}`} hover sx={{ '& td': { fontSize: '0.78rem', fontFamily: MONO_FONT } }}>
                          <TableCell>#{row.frameNumber}</TableCell>
                          <TableCell>{row.timestamp}s</TableCell>
                          <TableCell>{`${row.source} → ${row.destination}`}</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>{row.sni}</TableCell>
                          <TableCell>
                            <Chip size="small" color="secondary" variant="outlined" label={row.tlsVersion} sx={{ height: 20, fontFamily: MONO_FONT }} />
                          </TableCell>
                          <TableCell>{row.alpn}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Stack>
      )}

      {/* TAB 2: EXPLICIT-CONSENT LOCAL LOOPBACK PROXY */}
      {mainTab === 2 && (
        <Stack spacing={2}>
          <Alert severity="info">
            <AlertTitle>{t('http.proxy.noticeTitle')}</AlertTitle>
            {t('http.proxy.noticeBody', { port: displayPort })}
          </Alert>

          {proxyError && (
            <Alert severity="error" onClose={() => setProxyError(null)}>
              {proxyError}
            </Alert>
          )}

          <Card>
            <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ xs: 'stretch', sm: 'center' }}>
                <TextField
                  size="small"
                  label={t('http.proxy.portLabel')}
                  value={proxyPortInput}
                  disabled={Boolean(proxyStatus?.running)}
                  onChange={(e) => setProxyPortInput(e.target.value)}
                  sx={{ width: 150 }}
                  InputProps={{ sx: { fontFamily: MONO_FONT } }}
                />
                <Button
                  size="small"
                  variant="contained"
                  color={proxyStatus?.running ? 'error' : 'primary'}
                  startIcon={proxyStatus?.running ? <StopIcon /> : <PlayArrowIcon />}
                  disabled={proxyBusy}
                  onClick={() => void handleToggleProxy()}
                >
                  {proxyStatus?.running ? t('http.proxy.stop') : t('http.proxy.start')}
                </Button>
                <Chip
                  size="small"
                  color={proxyStatus?.running ? 'success' : 'default'}
                  variant="outlined"
                  sx={{ fontFamily: MONO_FONT }}
                  label={
                    proxyStatus?.running
                      ? t('http.proxy.running', { port: proxyStatus.port ?? displayPort })
                      : t('http.proxy.stopped')
                  }
                />
                <Box sx={{ flex: 1 }} />
                <Button size="small" variant="outlined" startIcon={<RefreshIcon />} onClick={() => void refreshProxyStatus()}>
                  {t('http.proxy.refresh')}
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  startIcon={<DeleteSweepOutlinedIcon />}
                  disabled={(proxyStatus?.entries.length ?? 0) === 0}
                  onClick={() => void handleClearProxy()}
                >
                  {t('http.proxy.clear')}
                </Button>
              </Stack>
            </CardContent>
          </Card>

          <Card>
            <CardContent sx={{ p: 0, '&:last-child': { pb: 0 } }}>
              <TableContainer sx={{ maxHeight: 360 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                      <TableCell>{t('http.proxy.colKind')}</TableCell>
                      <TableCell>{t('http.proxy.colTarget')}</TableCell>
                      <TableCell>{t('http.proxy.colStatus')}</TableCell>
                      <TableCell align="right">{t('http.proxy.colDuration')}</TableCell>
                      <TableCell align="right">{t('http.proxy.colSize')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(proxyStatus?.entries.length ?? 0) === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                          <Typography variant="body2" color="text.secondary">
                            {t('http.proxy.empty')}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      proxyStatus!.entries.map((entry) => (
                        <TableRow
                          key={entry.id}
                          hover
                          selected={selectedProxyEntry?.id === entry.id}
                          onClick={() => setSelectedProxyEntry(entry)}
                          sx={{ cursor: 'pointer', '& td': { fontFamily: MONO_FONT, fontSize: '0.78rem' } }}
                        >
                          <TableCell>
                            <Chip
                              size="small"
                              variant="outlined"
                              color={entry.kind === 'connect' ? 'secondary' : 'primary'}
                              label={entry.method}
                              sx={{ height: 20, fontFamily: MONO_FONT }}
                            />
                          </TableCell>
                          <TableCell
                            sx={{
                              maxWidth: 460,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis'
                            }}
                          >
                            {entry.url}
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              variant="outlined"
                              color={statusColor(entry.statusCode)}
                              label={entry.statusCode ?? '—'}
                              sx={{ height: 20, fontFamily: MONO_FONT }}
                            />
                          </TableCell>
                          <TableCell align="right">{entry.durationMs} ms</TableCell>
                          <TableCell align="right">{formatBytes(entry.responseBytes)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>

          {selectedProxyEntry && (
            <Card>
              <CardContent>
                <Typography variant="subtitle2" sx={{ mb: 1, fontFamily: MONO_FONT }}>
                  {selectedProxyEntry.method} {selectedProxyEntry.url}
                </Typography>
                <Divider sx={{ mb: 1.5 }} />
                <Box
                  component="pre"
                  sx={{
                    m: 0,
                    p: 1.25,
                    borderRadius: 1,
                    bgcolor: 'action.hover',
                    fontFamily: MONO_FONT,
                    fontSize: '0.75rem',
                    maxHeight: 220,
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap'
                  }}
                >
                  {selectedProxyEntry.responsePreview || '—'}
                </Box>
              </CardContent>
            </Card>
          )}
        </Stack>
      )}
    </Stack>
  );
}
