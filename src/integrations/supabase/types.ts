export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          action_type: string
          created_at: string
          description: string
          id: string
          ip_address: string | null
          metadata: Json | null
          user_id: string
        }
        Insert: {
          action_type: string
          created_at?: string
          description: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          user_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          description?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      ai_chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      balance_changes: {
        Row: {
          amount: number
          change_type: string
          created_at: string | null
          expires_at: string
          id: string
          user_id: string
        }
        Insert: {
          amount: number
          change_type: string
          created_at?: string | null
          expires_at?: string
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          change_type?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      binary_trades: {
        Row: {
          amount: number
          asset_name: string
          asset_symbol: string
          created_at: string
          direction: string
          duration_seconds: number
          entry_price: number
          exit_price: number | null
          expires_at: string
          id: string
          payout_rate: number
          profit_amount: number | null
          settled_at: string | null
          status: string
          user_id: string
        }
        Insert: {
          amount: number
          asset_name: string
          asset_symbol: string
          created_at?: string
          direction: string
          duration_seconds: number
          entry_price: number
          exit_price?: number | null
          expires_at: string
          id?: string
          payout_rate?: number
          profit_amount?: number | null
          settled_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          asset_name?: string
          asset_symbol?: string
          created_at?: string
          direction?: string
          duration_seconds?: number
          entry_price?: number
          exit_price?: number | null
          expires_at?: string
          id?: string
          payout_rate?: number
          profit_amount?: number | null
          settled_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          is_from_admin: boolean
          is_read: boolean
          message: string
          receiver_id: string | null
          sender_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          is_from_admin?: boolean
          is_read?: boolean
          message: string
          receiver_id?: string | null
          sender_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          is_from_admin?: boolean
          is_read?: boolean
          message?: string
          receiver_id?: string | null
          sender_id?: string
        }
        Relationships: []
      }
      chat_typing: {
        Row: {
          id: string
          is_admin: boolean | null
          last_typed: string
          user_id: string
        }
        Insert: {
          id?: string
          is_admin?: boolean | null
          last_typed?: string
          user_id: string
        }
        Update: {
          id?: string
          is_admin?: boolean | null
          last_typed?: string
          user_id?: string
        }
        Relationships: []
      }
      investment_plans: {
        Row: {
          created_at: string | null
          current_slots: number
          daily_return_rate: number
          description: string | null
          duration_days: number
          id: string
          image_url: string | null
          is_active: boolean | null
          max_amount: number | null
          max_concurrent_per_user: number | null
          max_slots: number | null
          min_amount: number
          name: string
        }
        Insert: {
          created_at?: string | null
          current_slots?: number
          daily_return_rate?: number
          description?: string | null
          duration_days: number
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          max_amount?: number | null
          max_concurrent_per_user?: number | null
          max_slots?: number | null
          min_amount: number
          name: string
        }
        Update: {
          created_at?: string | null
          current_slots?: number
          daily_return_rate?: number
          description?: string | null
          duration_days?: number
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          max_amount?: number | null
          max_concurrent_per_user?: number | null
          max_slots?: number | null
          min_amount?: number
          name?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          balance: number | null
          balance_lock_reason: string | null
          balance_locked: boolean | null
          bonus_code: string | null
          created_at: string | null
          email: string
          full_name: string | null
          id: string
          investment_returns: number | null
          password_reset_required: boolean | null
          phone: string | null
          referral_code: string | null
          referred_by: string | null
          updated_at: string | null
          withdrawal_password_hash: string | null
        }
        Insert: {
          balance?: number | null
          balance_lock_reason?: string | null
          balance_locked?: boolean | null
          bonus_code?: string | null
          created_at?: string | null
          email: string
          full_name?: string | null
          id: string
          investment_returns?: number | null
          password_reset_required?: boolean | null
          phone?: string | null
          referral_code?: string | null
          referred_by?: string | null
          updated_at?: string | null
          withdrawal_password_hash?: string | null
        }
        Update: {
          balance?: number | null
          balance_lock_reason?: string | null
          balance_locked?: boolean | null
          bonus_code?: string | null
          created_at?: string | null
          email?: string
          full_name?: string | null
          id?: string
          investment_returns?: number | null
          password_reset_required?: boolean | null
          phone?: string | null
          referral_code?: string | null
          referred_by?: string | null
          updated_at?: string | null
          withdrawal_password_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quest_claims: {
        Row: {
          claimed_at: string
          id: string
          quest_id: string
          reward_amount: number
          user_id: string
        }
        Insert: {
          claimed_at?: string
          id?: string
          quest_id: string
          reward_amount: number
          user_id: string
        }
        Update: {
          claimed_at?: string
          id?: string
          quest_id?: string
          reward_amount?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quest_claims_quest_id_fkey"
            columns: ["quest_id"]
            isOneToOne: false
            referencedRelation: "quests"
            referencedColumns: ["id"]
          },
        ]
      }
      quests: {
        Row: {
          activity_type: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          reward_amount: number
          target_count: number
          title: string
        }
        Insert: {
          activity_type: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          reward_amount?: number
          target_count?: number
          title: string
        }
        Update: {
          activity_type?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          reward_amount?: number
          target_count?: number
          title?: string
        }
        Relationships: []
      }
      referral_deposits: {
        Row: {
          commission_amount: number
          commission_rate: number
          created_at: string | null
          deposit_amount: number
          deposit_number: number
          id: string
          referred_id: string
          referrer_id: string
        }
        Insert: {
          commission_amount: number
          commission_rate: number
          created_at?: string | null
          deposit_amount: number
          deposit_number: number
          id?: string
          referred_id: string
          referrer_id: string
        }
        Update: {
          commission_amount?: number
          commission_rate?: number
          created_at?: string | null
          deposit_amount?: number
          deposit_number?: number
          id?: string
          referred_id?: string
          referrer_id?: string
        }
        Relationships: []
      }
      trading_vouchers: {
        Row: {
          amount: number
          code: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          is_redeemed: boolean
          redeemed_at: string | null
          redeemed_by: string | null
        }
        Insert: {
          amount: number
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_redeemed?: boolean
          redeemed_at?: string | null
          redeemed_by?: string | null
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_redeemed?: boolean
          redeemed_at?: string | null
          redeemed_by?: string | null
        }
        Relationships: []
      }
      transactions: {
        Row: {
          admin_note: string | null
          amount: number
          created_at: string | null
          id: string
          network: string | null
          receipt_url: string | null
          reference_id: string | null
          rejection_reason: string | null
          status: Database["public"]["Enums"]["transaction_status"] | null
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at: string | null
          user_id: string
          wallet_address: string | null
        }
        Insert: {
          admin_note?: string | null
          amount: number
          created_at?: string | null
          id?: string
          network?: string | null
          receipt_url?: string | null
          reference_id?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["transaction_status"] | null
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string | null
          user_id: string
          wallet_address?: string | null
        }
        Update: {
          admin_note?: string | null
          amount?: number
          created_at?: string | null
          id?: string
          network?: string | null
          receipt_url?: string | null
          reference_id?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["transaction_status"] | null
          type?: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string | null
          user_id?: string
          wallet_address?: string | null
        }
        Relationships: []
      }
      user_investments: {
        Row: {
          amount: number
          auto_reinvest: boolean
          cancel_penalty: number
          cancelled_at: string | null
          created_at: string | null
          end_date: string
          id: string
          is_active: boolean | null
          plan_id: string
          start_date: string | null
          total_earned: number | null
          user_id: string
        }
        Insert: {
          amount: number
          auto_reinvest?: boolean
          cancel_penalty?: number
          cancelled_at?: string | null
          created_at?: string | null
          end_date: string
          id?: string
          is_active?: boolean | null
          plan_id: string
          start_date?: string | null
          total_earned?: number | null
          user_id: string
        }
        Update: {
          amount?: number
          auto_reinvest?: boolean
          cancel_penalty?: number
          cancelled_at?: string | null
          created_at?: string | null
          end_date?: string
          id?: string
          is_active?: boolean | null
          plan_id?: string
          start_date?: string | null
          total_earned?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_investments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "investment_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          sent_by: string
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          sent_by: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          sent_by?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vip_tiers: {
        Row: {
          created_at: string
          id: string
          min_volume: number
          name: string
          perks: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          min_volume?: number
          name: string
          perks?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          min_volume?: number
          name?: string
          perks?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_adjust_balance: {
        Args: {
          p_balance_delta: number
          p_note?: string
          p_returns_delta: number
          p_type: Database["public"]["Enums"]["transaction_type"]
          p_user_id: string
        }
        Returns: undefined
      }
      admin_review_transaction: {
        Args: { p_approve: boolean; p_reason?: string; p_tx_id: string }
        Returns: undefined
      }
      admin_set_withdrawal_pin: {
        Args: { pin: string; target_user_id: string }
        Returns: boolean
      }
      cancel_investment: { Args: { p_investment_id: string }; Returns: number }
      claim_quest: { Args: { p_quest_id: string }; Returns: number }
      compute_streak: { Args: { p_user: string }; Returns: number }
      create_investment: {
        Args: { p_amount: number; p_plan_id: string }
        Returns: string
      }
      generate_bonus_code: { Args: never; Returns: string }
      generate_referral_code: { Args: never; Returns: string }
      generate_voucher_code: { Args: never; Returns: string }
      get_my_rewards: { Args: never; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_withdrawal_pin: { Args: never; Returns: boolean }
      log_user_activity: {
        Args: {
          p_action_type: string
          p_description: string
          p_metadata?: Json
        }
        Returns: undefined
      }
      place_binary_trade: {
        Args: {
          p_amount: number
          p_direction: string
          p_duration: number
          p_entry: number
          p_name: string
          p_payout: number
          p_symbol: string
        }
        Returns: {
          amount: number
          asset_name: string
          asset_symbol: string
          created_at: string
          direction: string
          duration_seconds: number
          entry_price: number
          exit_price: number | null
          expires_at: string
          id: string
          payout_rate: number
          profit_amount: number | null
          settled_at: string | null
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "binary_trades"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      redeem_voucher: { Args: { p_code: string }; Returns: number }
      request_withdrawal: {
        Args: {
          p_amount: number
          p_network: string
          p_pin: string
          p_source: string
          p_wallet: string
        }
        Returns: {
          admin_note: string | null
          amount: number
          created_at: string | null
          id: string
          network: string | null
          receipt_url: string | null
          reference_id: string | null
          rejection_reason: string | null
          status: Database["public"]["Enums"]["transaction_status"] | null
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at: string | null
          user_id: string
          wallet_address: string | null
        }
        SetofOptions: {
          from: "*"
          to: "transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      settle_binary_trade: {
        Args: { p_exit: number; p_trade_id: string }
        Returns: {
          amount: number
          asset_name: string
          asset_symbol: string
          created_at: string
          direction: string
          duration_seconds: number
          entry_price: number
          exit_price: number | null
          expires_at: string
          id: string
          payout_rate: number
          profit_amount: number | null
          settled_at: string | null
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "binary_trades"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      toggle_auto_reinvest: {
        Args: { p_enabled: boolean; p_investment_id: string }
        Returns: boolean
      }
      update_balance: {
        Args: {
          p_balance_delta: number
          p_returns_delta: number
          p_user_id: string
        }
        Returns: undefined
      }
      verify_withdrawal_pin: { Args: { pin: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user" | "moderator"
      transaction_status: "pending" | "approved" | "rejected"
      transaction_type:
        | "deposit"
        | "withdrawal"
        | "investment"
        | "return"
        | "refund"
        | "referral_bonus"
        | "referral_commission"
        | "trade"
        | "trade_profit"
        | "reward"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user", "moderator"],
      transaction_status: ["pending", "approved", "rejected"],
      transaction_type: [
        "deposit",
        "withdrawal",
        "investment",
        "return",
        "refund",
        "referral_bonus",
        "referral_commission",
        "trade",
        "trade_profit",
        "reward",
      ],
    },
  },
} as const
