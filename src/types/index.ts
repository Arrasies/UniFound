export type ItemType = 'lost' | 'found';
export type ItemStatus = 'open' | 'resolved';

export interface LostItem {
  id: string;
  user_id: string;
  university: string;
  type: ItemType;
  title: string;
  category: string;
  description: string | null;
  location_text: string;
  contact_info: string;
  image_url: string | null;
  status: ItemStatus;
  created_at: string;
}

export type RootStackParamList = {
  Auth: undefined;
  MainTabs: undefined;
  ItemDetail: { item: LostItem };
  EditItem: { item: LostItem };
};

export type MainTabParamList = {
  Feed: undefined;
  CreateItem: undefined;
  Profile: undefined;
};