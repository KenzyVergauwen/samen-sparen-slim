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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      accounts: {
        Row: {
          created_at: string
          goal_target: number
          household_id: string
          id: string
          name: string
          owner_partner: number | null
          unassigned: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          goal_target?: number
          household_id: string
          id?: string
          name: string
          owner_partner?: number | null
          unassigned?: number
        }
        Update: {
          created_at?: string
          goal_target?: number
          household_id?: string
          id?: string
          name?: string
          owner_partner?: number | null
          unassigned?: number
        }
        Relationships: [
          {
            foreignKeyName: "accounts_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      allocations: {
        Row: {
          created_at: string
          created_by: string | null
          details: NonNullable<Json>
          household_id: string
          id: string
          month: string
          total: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          details?: NonNullable<Json>
          household_id: string
          id?: string
          month?: string
          total: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          details?: NonNullable<Json>
          household_id?: string
          id?: string
          month?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "allocations_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      household_members: {
        Row: {
          email: string | null
          household_id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          household_id: string
          joined_at?: string
          user_id: string
        }
        Update: {
          email?: string | null
          household_id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_members_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          created_at: string
          created_by: string
          id: string
          invite_code: string
          name: string
          partner1_name: string
          partner2_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          invite_code?: string
          name?: string
          partner1_name?: string
          partner2_name?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          invite_code?: string
          name?: string
          partner1_name?: string
          partner2_name?: string
        }
        Relationships: []
      }
      incomes: {
        Row: {
          amount: number
          created_at: string
          household_id: string
          id: string
          month: string
          name: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          household_id: string
          id?: string
          month?: string
          name: string
        }
        Update: {
          amount?: number
          created_at?: string
          household_id?: string
          id?: string
          month?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "incomes_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      pots: {
        Row: {
          account_id: string
          archived_at: string | null
          balance: number
          color: string
          created_at: string
          household_id: string
          icon: string
          id: string
          is_temporary: boolean
          monthly_budget: number
          name: string
          target_amount: number | null
          target_date: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          archived_at?: string | null
          balance?: number
          color?: string
          created_at?: string
          household_id: string
          icon?: string
          id?: string
          is_temporary?: boolean
          monthly_budget?: number
          name: string
          target_amount?: number | null
          target_date?: string | null
        }
        Update: {
          account_id?: string
          archived_at?: string | null
          balance?: number
          color?: string
          created_at?: string
          household_id?: string
          icon?: string
          id?: string
          is_temporary?: boolean
          monthly_budget?: number
          name?: string
          target_amount?: number | null
          target_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pots_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pots_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          description: string | null
          household_id: string
          id: string
          kind: string
          label: string | null
          pot_id: string | null
          to_pot_id: string | null
          tx_date: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          household_id: string
          id?: string
          kind: string
          label?: string | null
          pot_id?: string | null
          to_pot_id?: string | null
          tx_date?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          household_id?: string
          id?: string
          kind?: string
          label?: string | null
          pot_id?: string | null
          to_pot_id?: string | null
          tx_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_pot_id_fkey"
            columns: ["pot_id"]
            isOneToOne: false
            referencedRelation: "pots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_to_pot_id_fkey"
            columns: ["to_pot_id"]
            isOneToOne: false
            referencedRelation: "pots"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      archive_pot: { Args: { _pot: string; _to: string }; Returns: undefined }
      archive_pot_to_buffer: { Args: { _pot: string }; Returns: undefined }
      assign_money: {
        Args: { _account: string; _amount: number; _desc: string; _pot: string }
        Returns: undefined
      }
      confirm_allocation: { Args: { _hid: string }; Returns: number }
      confirm_month_allocation: {
        Args: { _hid: string; _month: string }
        Returns: number
      }
      create_household: {
        Args: { _name: string; _p1: string; _p2: string }
        Returns: string
      }
      delete_account: { Args: { _account: string }; Returns: undefined }
      delete_transaction: { Args: { _tx: string }; Returns: undefined }
      is_member: { Args: { _hid: string }; Returns: boolean }
      join_household: { Args: { _code: string }; Returns: string }
      load_demo: { Args: { _hid: string }; Returns: undefined }
      move_money: {
        Args: { _amount: number; _desc: string; _from: string; _to: string }
        Returns: undefined
      }
      record_expense: {
        Args: { _amount: number; _date: string; _desc: string; _pot: string }
        Returns: undefined
      }
      set_account_balance: {
        Args: { _account: string; _balance: number }
        Returns: undefined
      }
      update_expense: {
        Args: {
          _amount: number
          _date: string
          _desc: string
          _pot: string
          _tx: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
