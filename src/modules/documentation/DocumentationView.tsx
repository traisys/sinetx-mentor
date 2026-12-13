import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Collapse,
  Divider,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import OpenInNewOutlinedIcon from '@mui/icons-material/OpenInNewOutlined';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { useI18n } from '../../renderer/i18n';
import {
  filterDocSections,
  flattenDocArticles,
  getDocumentationSections
} from './content';
import type { DocBadgeLevel, DocBlock, DocTargetPageId } from './types';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

function levelChipColor(level: DocBadgeLevel): 'primary' | 'info' | 'secondary' | 'success' {
  switch (level) {
    case 'basics':
      return 'primary';
    case 'guide':
      return 'info';
    case 'deep-dive':
      return 'secondary';
    case 'playbook':
      return 'success';
  }
}

export interface DocumentationViewProps {
  selectedArticleId: string;
  onSelectArticle: (articleId: string) => void;
  onOpenModule: (pageId: DocTargetPageId) => void;
}

export function DocumentationView({
  selectedArticleId,
  onSelectArticle,
  onOpenModule
}: DocumentationViewProps) {
  const { language, t } = useI18n();
  const sections = useMemo(() => getDocumentationSections(language), [language]);
  const allFlat = useMemo(() => flattenDocArticles(sections), [sections]);

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const s of sections) initial[s.id] = true;
    return initial;
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const readerRef = useRef<HTMLDivElement | null>(null);

  const filteredSections = useMemo(
    () => filterDocSections(sections, searchQuery),
    [sections, searchQuery]
  );

  const activeIndex = useMemo(() => {
    const idx = allFlat.findIndex((item) => item.article.id === selectedArticleId);
    return idx >= 0 ? idx : 0;
  }, [allFlat, selectedArticleId]);

  const activeEntry = allFlat[activeIndex];
  const prevEntry = activeIndex > 0 ? allFlat[activeIndex - 1] : null;
  const nextEntry = activeIndex < allFlat.length - 1 ? allFlat[activeIndex + 1] : null;

  // Ensure the active article's section is expanded and scroll reader to top on switch.
  useEffect(() => {
    if (!activeEntry) return;
    setExpandedSections((prev) =>
      prev[activeEntry.section.id] ? prev : { ...prev, [activeEntry.section.id]: true }
    );
    if (readerRef.current) {
      readerRef.current.scrollTop = 0;
    }
  }, [activeEntry]);

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  const handleCopyCode = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      // Ignore clipboard permission errors in restricted contexts.
    }
  };

  const renderBlock = (block: DocBlock, idx: number) => {
    switch (block.kind) {
      case 'heading':
        return (
          <Typography key={idx} variant="subtitle1" sx={{ fontWeight: 700, pt: 1 }}>
            {block.text}
          </Typography>
        );

      case 'paragraph':
        return (
          <Typography key={idx} variant="body2" sx={{ lineHeight: 1.68, color: 'text.primary' }}>
            {block.text}
          </Typography>
        );

      case 'bullets':
        return (
          <Stack key={idx} component="ul" spacing={1} sx={{ m: 0, pl: 2.5 }}>
            {block.items.map((item, i) => (
              <Box component="li" key={i} sx={{ lineHeight: 1.6 }}>
                <Typography variant="body2" component="span">
                  {item.term && (
                    <Box component="strong" sx={{ color: 'text.primary', mr: 0.75 }}>
                      {item.term}:
                    </Box>
                  )}
                  <Box component="span" sx={{ color: 'text.secondary' }}>
                    {item.text}
                  </Box>
                </Typography>
              </Box>
            ))}
          </Stack>
        );

      case 'steps':
        return (
          <Stack key={idx} spacing={1.1}>
            {block.items.map((step, i) => (
              <Stack key={i} direction="row" spacing={1.25} alignItems="flex-start">
                <Chip
                  size="small"
                  color="primary"
                  label={i + 1}
                  sx={{
                    minWidth: 24,
                    height: 22,
                    fontFamily: MONO_FONT,
                    fontWeight: 700,
                    mt: 0.15
                  }}
                />
                <Typography variant="body2" sx={{ lineHeight: 1.6, flex: 1 }}>
                  {step}
                </Typography>
              </Stack>
            ))}
          </Stack>
        );

      case 'table':
        return (
          <TableContainer
            key={idx}
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: 1.5,
              overflowX: 'auto'
            }}
          >
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'action.hover' }}>
                  {block.columns.map((col, ci) => (
                    <TableCell key={ci} sx={{ fontWeight: 700, fontSize: '0.76rem' }}>
                      {col}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {block.rows.map((row, ri) => (
                  <TableRow key={ri} hover>
                    {row.map((cell, ci) => (
                      <TableCell
                        key={ci}
                        sx={{
                          fontSize: '0.8rem',
                          fontFamily: ci === 0 ? MONO_FONT : 'inherit',
                          fontWeight: ci === 0 ? 600 : 400,
                          verticalAlign: 'top'
                        }}
                      >
                        {cell}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        );

      case 'code': {
        const key = `${activeEntry?.article.id ?? 'doc'}-${idx}`;
        const copied = copiedKey === key;
        return (
          <Box
            key={idx}
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: 1.5,
              bgcolor: 'action.hover',
              overflow: 'hidden'
            }}
          >
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              sx={{ px: 1.5, py: 0.5, borderBottom: 1, borderColor: 'divider' }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                {block.label || t('docs.codeLabel')}
              </Typography>
              <Tooltip title={copied ? t('docs.copied') : t('docs.copy')}>
                <IconButton size="small" onClick={() => void handleCopyCode(key, block.code)}>
                  {copied ? (
                    <CheckIcon sx={{ fontSize: 15 }} color="success" />
                  ) : (
                    <ContentCopyIcon sx={{ fontSize: 15 }} />
                  )}
                </IconButton>
              </Tooltip>
            </Stack>
            <Box
              component="pre"
              sx={{
                m: 0,
                px: 1.5,
                py: 1,
                fontFamily: MONO_FONT,
                fontSize: '0.8rem',
                overflowX: 'auto'
              }}
            >
              {block.code}
            </Box>
          </Box>
        );
      }

      case 'callout':
        return (
          <Alert
            key={idx}
            severity={block.severity === 'tip' ? 'success' : block.severity}
            variant="outlined"
          >
            <AlertTitle sx={{ fontWeight: 700 }}>{block.title}</AlertTitle>
            {block.text}
          </Alert>
        );
    }
  };

  return (
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '285px minmax(0, 1fr)' },
        gap: 2,
        height: '100%'
      }}
    >
      {/* Left Internal Documentation Menu */}
      <Card
        sx={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          overflow: 'hidden'
        }}
      >
        <Box sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider' }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              {t('docs.title')}
            </Typography>
            <Chip
              size="small"
              variant="outlined"
              label={t('docs.topicCount', { count: allFlat.length })}
              sx={{ height: 20, fontFamily: MONO_FONT, fontSize: '0.7rem' }}
            />
          </Stack>
          <TextField
            size="small"
            fullWidth
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('docs.searchPlaceholder')}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
              endAdornment: searchQuery ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearchQuery('')}>
                    <ClearIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : null
            }}
          />
        </Box>

        <Box sx={{ flex: 1, overflowY: 'auto', py: 0.75 }}>
          {filteredSections.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: 'center' }}>
              {t('docs.noResults')}
            </Typography>
          ) : (
            <List dense disablePadding>
              {filteredSections.map((section) => {
                const isOpen = Boolean(searchQuery.trim()) || Boolean(expandedSections[section.id]);
                return (
                  <Box key={section.id} sx={{ mb: 0.25 }}>
                    <ListItemButton
                      onClick={() => toggleSection(section.id)}
                      sx={{ py: 0.5, px: 1.25 }}
                    >
                      {isOpen ? (
                        <ExpandMoreIcon sx={{ fontSize: 16, mr: 0.75, color: 'text.secondary' }} />
                      ) : (
                        <ChevronRightIcon sx={{ fontSize: 16, mr: 0.75, color: 'text.secondary' }} />
                      )}
                      <ListItemText
                        primary={section.title}
                        primaryTypographyProps={{
                          variant: 'caption',
                          sx: {
                            fontWeight: 700,
                            letterSpacing: '0.03em',
                            textTransform: 'uppercase',
                            color: 'text.secondary'
                          }
                        }}
                      />
                    </ListItemButton>

                    <Collapse in={isOpen} timeout="auto" unmountOnExit>
                      <List dense disablePadding>
                        {section.articles.map((article) => {
                          const selected = activeEntry?.article.id === article.id;
                          return (
                            <ListItemButton
                              key={article.id}
                              selected={selected}
                              onClick={() => onSelectArticle(article.id)}
                              sx={{
                                pl: 3.5,
                                pr: 1.5,
                                py: 0.6,
                                borderLeft: '2px solid',
                                borderColor: selected ? 'secondary.main' : 'transparent'
                              }}
                            >
                              <ListItemText
                                primary={article.title}
                                primaryTypographyProps={{
                                  variant: 'body2',
                                  sx: {
                                    fontSize: '0.8rem',
                                    fontWeight: selected ? 600 : 400,
                                    color: selected ? 'primary.main' : 'text.primary'
                                  }
                                }}
                              />
                            </ListItemButton>
                          );
                        })}
                      </List>
                    </Collapse>
                  </Box>
                );
              })}
            </List>
          )}
        </Box>
      </Card>

      {/* Right Reading Pane */}
      <Card
        ref={readerRef}
        sx={{
          minHeight: 0,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {activeEntry && (
          <CardContent sx={{ p: { xs: 2, md: 3 }, maxWidth: 880 }}>
            <Stack spacing={2}>
              {/* Breadcrumbs + Level Badge + Jump to Module */}
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                justifyContent="space-between"
                spacing={1}
              >
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                    {activeEntry.section.title}
                  </Typography>
                  <Chip
                    size="small"
                    variant="outlined"
                    color={levelChipColor(activeEntry.article.level)}
                    label={t(`docs.level.${activeEntry.article.level}`)}
                    sx={{ height: 20, fontSize: '0.7rem', fontWeight: 600 }}
                  />
                </Stack>

                {activeEntry.article.targetPage && (
                  <Button
                    size="small"
                    variant="outlined"
                    endIcon={<OpenInNewOutlinedIcon sx={{ fontSize: 15 }} />}
                    onClick={() => onOpenModule(activeEntry.article.targetPage!)}
                  >
                    {t('docs.openModule')}
                  </Button>
                )}
              </Stack>

              {/* Title & Summary */}
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.75 }}>
                  {activeEntry.article.title}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                  {activeEntry.article.summary}
                </Typography>
              </Box>

              <Divider />

              {/* Rich Educational Content Blocks */}
              <Stack spacing={2}>
                {activeEntry.article.blocks.map((block, idx) => renderBlock(block, idx))}
              </Stack>

              <Divider sx={{ pt: 1 }} />

              {/* Sequential Previous / Next Topic Footer */}
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                spacing={1.25}
              >
                <Box>
                  {prevEntry && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<ArrowBackIcon fontSize="small" />}
                      onClick={() => onSelectArticle(prevEntry.article.id)}
                    >
                      {prevEntry.article.title}
                    </Button>
                  )}
                </Box>
                <Box>
                  {nextEntry && (
                    <Button
                      size="small"
                      variant="contained"
                      endIcon={<ArrowForwardIcon fontSize="small" />}
                      onClick={() => onSelectArticle(nextEntry.article.id)}
                    >
                      {nextEntry.article.title}
                    </Button>
                  )}
                </Box>
              </Stack>
            </Stack>
          </CardContent>
        )}
      </Card>
    </Box>
  );
}
