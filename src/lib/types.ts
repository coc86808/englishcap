export interface ClientFlashcard {
  id: string;
  word: string;
  phonetic: string;
  audioUrl: string;
  partOfSpeech: string;
  englishMeaning: string;
  banglaMeaning: string;
  synonyms: string[];
  antonyms: string[];
  exampleSentence: string;
  orderIndex?: number;
}

export interface ClientDeck {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  cards: ClientFlashcard[];
}

export interface ClientUser {
  userId: string;
  name: string;
  email: string;
  phone: string;
  role: "STUDENT" | "ADMIN";
}

export interface ClientOrder {
  id: string;
  orderCode: string;
  deckTitle: string;
  printLayout: "DUPLEX" | "FOLD";
  cardCount: number;
  cardsSnapshotJson: string;
  customerName: string;
  customerPhone: string;
  deliveryZone: "INSIDE_DHAKA" | "OUTSIDE_DHAKA";
  district: string;
  address: string;
  deliveryNote: string;
  paymentMethod: "COD" | "BKASH" | "NAGAD" | "ROCKET";
  paymentVerified: boolean;
  senderPhone: string;
  trxId: string;
  cardsSubtotalBdt: number;
  deliveryChargeBdt: number;
  totalBdt: number;
  status: "PENDING" | "PAYMENT_VERIFIED" | "PRINTING" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  trackingNote: string;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}
