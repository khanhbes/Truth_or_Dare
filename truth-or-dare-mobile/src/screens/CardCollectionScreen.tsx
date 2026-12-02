/**
 * CardCollectionScreen — Mobile card collection viewer.
 * Supports filtering by type, level, favorites, full text search,
 * locked card states, and detail previews.
 *
 * Every card is the card face of the table (GameCard, CardFace) in the same 11:15 frame: the grid
 * takes as many columns as fit its width with cells of at least MIN_CELL_WIDTH, the detail view
 * draws the card as large as the window allows (at most the web's 352 × 480).
 */
import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Search,
  ArrowLeft,
  Lock,
  X,
  BookOpen,
} from 'lucide-react-native';
import type { CardItem, CardLevel } from '@/shared/types';
import { GameCard, getCardHeightForWidth, getCardWidthForHeight } from '@/components/GameCard';
import { AppModal } from '@/components/AppModal';
import { compareCollectionCards } from '@/shared/utils/cardOrdering';
import { COLORS, FONTS } from '@/theme';

/** Narrowest grid cell: chips, a picture box of about 100 and three lines of words. */
const MIN_CELL_WIDTH = 170;
const GRID_GAP = 10;
/** The web's detail card: 22rem wide. */
const DETAIL_MAX_WIDTH = 352;

type CollectionTab = 'all' | 'truth' | 'dare' | 'favorites' | CardLevel;

export interface CardCollectionScreenProps {
  cards: CardItem[];
  favorites: string[];
  unlockedCardIds?: string[];
  mode?: 'player' | 'developer';
  onToggleFavorite: (cardId: string) => void;
  onBack: () => void;
}

const TABS: { id: CollectionTab; label: string; icon?: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'truth', label: 'Sự thật', icon: '💬' },
  { id: 'dare', label: 'Thử thách', icon: '🔥' },
  { id: 'favorites', label: 'Yêu thích', icon: '♥' },
  { id: 'gentle', label: 'Nhẹ nhàng', icon: '🌸' },
  { id: 'intimate', label: 'Thân mật', icon: '✨' },
  { id: 'passionate', label: 'Nồng nhiệt', icon: '💋' },
];

export const CardCollectionScreen: React.FC<CardCollectionScreenProps> = ({
  cards,
  favorites,
  unlockedCardIds,
  mode = 'player',
  onToggleFavorite,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<CollectionTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCard, setSelectedCard] = useState<CardItem | null>(null);
  const [gridWidth, setGridWidth] = useState(0);
  const viewport = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const unlockedSet = useMemo(() => new Set(unlockedCardIds ?? []), [unlockedCardIds]);
  const isDev = mode === 'developer';

  // Every cell of the grid the same size, in the 11:15 frame.
  const columns = Math.max(2, Math.floor((gridWidth + GRID_GAP) / (MIN_CELL_WIDTH + GRID_GAP)));
  const cellWidth = Math.floor((gridWidth - GRID_GAP * (columns - 1)) / columns);
  const cellHeight = getCardHeightForWidth(cellWidth);

  // The detail card as large as the window allows, inside AppModal's padding; the close button
  // sits on its corner.
  const detailRoomHeight = viewport.height - insets.top - insets.bottom - 24 - 16;
  const detailRoomWidth = viewport.width - insets.left - insets.right - 32 - 24;
  const detailWidth = Math.max(
    160,
    Math.min(DETAIL_MAX_WIDTH, detailRoomWidth, getCardWidthForHeight(detailRoomHeight)),
  );

  const filteredCards = useMemo(() => {
    let list = [...cards].sort(compareCollectionCards);

    // Tab filter
    if (activeTab === 'truth') {
      list = list.filter((c) => c.type === 'truth');
    } else if (activeTab === 'dare') {
      list = list.filter((c) => c.type === 'dare');
    } else if (activeTab === 'favorites') {
      list = list.filter((c) => favorites.includes(c.id));
    } else if (activeTab === 'gentle' || activeTab === 'intimate' || activeTab === 'passionate') {
      list = list.filter((c) => c.level === activeTab);
    }

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (c) =>
          c.content.toLowerCase().includes(q) ||
          c.hint?.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q),
      );
    }

    return list;
  }, [cards, activeTab, favorites, searchQuery]);

  const renderCardItem = ({ item, index }: { item: CardItem; index: number }) => {
    const isUnlocked = isDev || unlockedCardIds === undefined || unlockedSet.has(item.id);
    const isFav = favorites.includes(item.id);

    if (!isUnlocked) {
      return (
        <View style={[styles.lockedCard, { width: cellWidth, height: cellHeight }]}>
          <Lock size={24} color="rgba(255, 107, 157, 0.4)" />
          <Text style={styles.lockedNumber}>#{index + 1}</Text>
          <Text style={styles.lockedText}>Mở khóa qua quá trình chơi</Text>
        </View>
      );
    }

    return (
      <GameCard
        card={item}
        width={cellWidth}
        variant="grid"
        isFavorited={isFav}
        onToggleFavorite={onToggleFavorite}
        onPress={() => setSelectedCard(item)}
      />
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn}>
          <ArrowLeft size={18} color="#fff" />
        </Pressable>
        <View style={styles.titleContainer}>
          <Text style={styles.headerTitle}>Bộ Sưu Tập Thẻ</Text>
          <Text style={styles.headerSubtitle}>
            {filteredCards.length} lá · {favorites.length} đã thích
          </Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      {/* Search Input */}
      <View style={styles.searchBar}>
        <Search size={16} color={COLORS.neutral400} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Tìm nội dung, gợi ý..."
          placeholderTextColor="rgba(255,255,255,0.3)"
          style={styles.searchInput}
        />
        {Boolean(searchQuery) && (
          <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
            <X size={16} color={COLORS.neutral400} />
          </Pressable>
        )}
      </View>

      <View style={styles.collectionBody}>
      {/* Tabs */}
      <View style={styles.tabsWrapper}>
        <FlatList
          showsVerticalScrollIndicator={false}
          data={TABS}
          keyExtractor={(t) => t.id}
          contentContainerStyle={styles.tabsContainer}
          renderItem={({ item: tab }) => {
            const isActive = activeTab === tab.id;
            return (
              <Pressable
                onPress={() => setActiveTab(tab.id)}
                style={[styles.tabBtn, isActive && styles.tabBtnActive]}
              >
                {Boolean(tab.icon) && (
                  <Text style={styles.tabIcon}>{tab.icon}</Text>
                )}
                <Text
                  style={[
                    styles.tabBtnText,
                    isActive && styles.tabBtnTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>

      {/* Cards List: as many columns as fit, every cell the same size. */}
      <View style={styles.grid} onLayout={(event) => setGridWidth(Math.floor(event.nativeEvent.layout.width))}>
        {gridWidth > 0 && (
          <FlatList
            // A new column count needs a new list (FlatList cannot change numColumns in place).
            key={`columns-${columns}`}
            testID="collection-grid"
            data={filteredCards}
            keyExtractor={(item) => item.id}
            renderItem={renderCardItem}
            numColumns={columns}
            columnWrapperStyle={styles.cardsRow}
            contentContainerStyle={styles.cardsList}
            showsVerticalScrollIndicator={false}
            initialNumToRender={columns * 3}
            windowSize={7}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <BookOpen size={40} color="rgba(255, 107, 157, 0.4)" />
                <Text style={styles.emptyTitle}>Không tìm thấy thẻ nào</Text>
                <Text style={styles.emptySub}>Thử tìm kiếm với từ khóa khác</Text>
              </View>
            }
          />
        )}
      </View>
      </View>

      {/* Detail Preview Modal */}
      {selectedCard && (
        <AppModal
          visible={Boolean(selectedCard)}
          onRequestClose={() => setSelectedCard(null)}
          dismissOnBackdrop
        >
          <View testID="collection-detail" style={{ width: detailWidth }}>
            <GameCard
              card={selectedCard}
              width={detailWidth}
              variant="detail"
              isFavorited={favorites.includes(selectedCard.id)}
              onToggleFavorite={onToggleFavorite}
            />
            <Pressable
              testID="collection-detail-close"
              accessibilityRole="button"
              accessibilityLabel="Đóng chi tiết lá bài"
              onPress={() => setSelectedCard(null)}
              hitSlop={8}
              style={styles.closePreviewBtn}
            >
              <X size={16} color={COLORS.neutral300} />
            </Pressable>
          </View>
        </AppModal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: FONTS.serifBold,
    fontSize: 18,
    color: COLORS.gold,
  },
  headerSubtitle: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11,
    color: COLORS.neutral400,
    marginTop: 2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 38,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.bodyRegular,
    fontSize: 13,
    color: '#fff',
    height: '100%',
  },
  tabsWrapper: {
    width: 126,
    marginRight: 12,
  },
  tabsContainer: {
    gap: 6,
    paddingBottom: 8,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  tabBtnActive: {
    backgroundColor: 'rgba(244, 63, 94, 0.25)',
    borderColor: 'rgba(251, 113, 133, 0.6)',
  },
  tabIcon: {
    fontSize: 12,
  },
  tabBtnText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    color: COLORS.neutral400,
  },
  tabBtnTextActive: {
    color: '#ffe4e6',
    fontFamily: FONTS.bodySemiBold,
  },
  grid: {
    flex: 1,
    minWidth: 0,
  },
  cardsList: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  cardsRow: {
    justifyContent: 'flex-start',
    gap: GRID_GAP,
    marginBottom: GRID_GAP,
  },
  lockedCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 157, 0.15)',
    backgroundColor: 'rgba(20, 10, 15, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  lockedNumber: {
    fontFamily: FONTS.serifBold,
    fontSize: 14,
    color: 'rgba(255, 107, 157, 0.4)',
    marginTop: 8,
  },
  lockedText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    color: COLORS.neutral500,
    textAlign: 'center',
    marginTop: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 15,
    color: '#fff',
    marginTop: 12,
  },
  emptySub: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    color: COLORS.neutral400,
    marginTop: 4,
  },
  collectionBody: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 0,
  },
  // On the card's corner, as on the web.
  closePreviewBtn: {
    position: 'absolute',
    top: -12,
    right: -12,
    zIndex: 5,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#262626',
    borderWidth: 1,
    borderColor: '#525252',
  },
});
