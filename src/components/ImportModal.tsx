import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useColorScheme } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import * as DocumentPicker from 'expo-document-picker';
import { useSQLiteContext } from 'expo-sqlite';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { importFromFile, type ImportResult } from '@/services/google-import';

interface ImportModalProps {
  visible: boolean;
  onClose: () => void;
  onImportComplete?: () => void;
}

export function ImportModal({ visible, onClose, onImportComplete }: ImportModalProps) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const db = useSQLiteContext();

  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  const handlePickFile = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'application/vnd.google-earth.kml+xml', '*/*'],
        copyToCacheDirectory: false,
      });

      if (picked.canceled || !picked.assets?.[0]) return;

      const file = picked.assets[0];
      console.log('[ImportModal] DocumentPicker returned:', file);
      console.log(`[ImportModal] URI to process: ${file.uri}`);
      
      setImporting(true);
      activateKeepAwakeAsync('import');
      setProgress(0);
      setStatusText('Reading file...');
      setResult(null);

      const importResult = await importFromFile(
        db,
        file.uri,
        file.name,
        (p, msg) => {
          setProgress(p);
          setStatusText(msg);
        }
      );

      setResult(importResult);
      setImporting(false);
      deactivateKeepAwake('import');

      if (importResult.success) {
        onImportComplete?.();
      }
    } catch (e) {
      setImporting(false);
      deactivateKeepAwake('import');
      setResult({
        success: false,
        pointsImported: 0,
        visitsImported: 0,
        routesImported: 0,
        dateRange: null,
        error: e instanceof Error ? e.message : 'Unknown error',
      });
    }
  };

  const handleClose = () => {
    if (!importing) {
      setResult(null);
      setProgress(0);
      setStatusText('');
      setShowGuide(false);
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <Animated.View
          entering={FadeIn.duration(200)}
          exiting={FadeOut.duration(200)}
        >
          <Pressable
            style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
            onPress={(e) => e.stopPropagation()}
          >
            {showGuide ? (
              <View style={styles.guideContainer}>
                <ThemedText style={[styles.title, { color: colors.text }]}>
                  How to Export
                </ThemedText>
                <ScrollView style={styles.guideScroll} showsVerticalScrollIndicator={false}>
                  <ThemedText style={[styles.guideText, { color: colors.text }]}>
                    <ThemedText style={{fontWeight: '700'}}>Method 1: Direct from Android (New)</ThemedText>{'\n'}
                    1. Open your phone's system <ThemedText style={{fontWeight: '700'}}>Settings</ThemedText> app (not Maps).{'\n'}
                    2. Go to <ThemedText style={{fontWeight: '700'}}>Location</ThemedText> → <ThemedText style={{fontWeight: '700'}}>Location Services</ThemedText>.{'\n'}
                    3. Tap on <ThemedText style={{fontWeight: '700'}}>Timeline</ThemedText>.{'\n'}
                    4. Tap <ThemedText style={{fontWeight: '700'}}>Export Timeline data</ThemedText>.{'\n'}
                    5. Save the .json file and select it here!{'\n\n'}
                    <ThemedText style={{fontWeight: '700'}}>Method 2: Google Takeout (Legacy)</ThemedText>{'\n'}
                    If your Timeline hasn't moved to your device yet, go to <ThemedText style={{fontWeight: '700'}}>takeout.google.com</ThemedText>, deselect all, select Location History, export as JSON, download the zip, and extract it.
                  </ThemedText>
                </ScrollView>
                <Pressable
                  onPress={() => setShowGuide(false)}
                  style={({ pressed }) => [
                    styles.doneButton,
                    {
                      backgroundColor: colors.backgroundElement,
                      opacity: pressed ? 0.85 : 1,
                      marginTop: 0,
                    },
                  ]}
                >
                  <ThemedText style={[styles.doneText, { color: colors.text }]}>Back</ThemedText>
                </Pressable>
              </View>
            ) : (
              <>
                <ThemedText style={[styles.title, { color: colors.text }]}>
                  Import Location History
                </ThemedText>

                <ThemedText style={[styles.description, { color: colors.textSecondary }]}>
                  Import your Google Maps Timeline data from a Takeout export (JSON or KML format).
                </ThemedText>

                {!importing && !result && (
                  <Pressable onPress={() => setShowGuide(true)} style={styles.guideLink}>
                    <ThemedText style={[styles.guideLinkText, { color: colors.primary }]}>
                      How to get my data?
                    </ThemedText>
                  </Pressable>
                )}

                {!importing && !result && (
                  <Pressable
                    onPress={handlePickFile}
                    style={({ pressed }) => [
                      styles.importButton,
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        backgroundColor: colors.primary,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="folder-open-outline" size={18} color="#FFF" />
                    <ThemedText style={styles.buttonText}>Select File</ThemedText>
                  </Pressable>
                )}

                {importing && (
                  <View style={styles.progressContainer}>
                    <View style={[styles.progressBg, { backgroundColor: colors.backgroundElement }]}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            backgroundColor: colors.primary,
                            width: `${Math.min(progress, 100)}%`,
                          },
                        ]}
                      />
                    </View>
                    <ThemedText style={[styles.progressText, { color: colors.textSecondary }]}>
                      {statusText}
                    </ThemedText>
                  </View>
                )}

                {result && (
                  <View style={styles.resultContainer}>
                    {result.success ? (
                      <>
                        <Ionicons name="checkmark-circle" size={36} color={colors.success} />
                        <ThemedText style={[styles.resultTitle, { color: colors.success }]}>
                          Import Successful
                        </ThemedText>
                        <View style={styles.resultStats}>
                          <ThemedText style={[styles.resultStat, { color: colors.text }]}>
                            {result.pointsImported.toLocaleString()} points
                          </ThemedText>
                          <ThemedText style={[styles.resultStat, { color: colors.text }]}>
                            {result.visitsImported.toLocaleString()} visits
                          </ThemedText>
                          <ThemedText style={[styles.resultStat, { color: colors.text }]}>
                            {result.routesImported.toLocaleString()} routes
                          </ThemedText>
                        </View>
                        {result.dateRange && (
                          <ThemedText style={[styles.dateRange, { color: colors.textSecondary }]}>
                            {result.dateRange.start} — {result.dateRange.end}
                          </ThemedText>
                        )}
                      </>
                    ) : (
                      <>
                        <Ionicons name="close-circle" size={36} color={colors.error} />
                        <ThemedText style={[styles.resultTitle, { color: colors.error }]}>
                          Import Failed
                        </ThemedText>
                        <ThemedText style={[styles.resultError, { color: colors.textSecondary }]}>
                          {result.error}
                        </ThemedText>
                      </>
                    )}
                    <Pressable
                      onPress={handleClose}
                      style={({ pressed }) => [
                        styles.doneButton,
                        {
                          backgroundColor: colors.backgroundElement,
                          opacity: pressed ? 0.85 : 1,
                        },
                      ]}
                    >
                      <ThemedText style={[styles.doneText, { color: colors.text }]}>Done</ThemedText>
                    </Pressable>
                  </View>
                )}
              </>
            )}
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  sheet: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    padding: Spacing.four,
    borderWidth: 1,
    gap: Spacing.three,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  importButton: {
    paddingVertical: Spacing.two + 6,
    borderRadius: 14,
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  progressContainer: {
    gap: Spacing.two,
  },
  progressBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    textAlign: 'center',
  },
  resultContainer: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  resultIcon: {
    fontSize: 36,
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  resultStats: {
    gap: 4,
    alignItems: 'center',
  },
  resultStat: {
    fontSize: 14,
  },
  dateRange: {
    fontSize: 12,
    marginTop: 4,
  },
  resultError: {
    fontSize: 13,
    textAlign: 'center',
  },
  doneButton: {
    marginTop: Spacing.two,
    paddingVertical: Spacing.two + 4,
    paddingHorizontal: Spacing.five,
    borderRadius: 12,
  },
  doneText: {
    fontSize: 14,
    fontWeight: '600',
  },
  guideContainer: {
    gap: Spacing.three,
    maxHeight: '80%',
  },
  guideScroll: {
    maxHeight: 300,
  },
  guideText: {
    fontSize: 14,
    lineHeight: 22,
  },
  guideLink: {
    alignSelf: 'center',
    marginVertical: -Spacing.one,
  },
  guideLinkText: {
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});

