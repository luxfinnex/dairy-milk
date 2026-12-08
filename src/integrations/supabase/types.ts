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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          farm_location: string
          farm_name: string
          id: boolean
          milk_price_per_litre: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          farm_location?: string
          farm_name?: string
          id?: boolean
          milk_price_per_litre?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          farm_location?: string
          farm_name?: string
          id?: boolean
          milk_price_per_litre?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      cow_events: {
        Row: {
          cow_id: string
          created_at: string
          created_by: string | null
          event_date: string
          event_type: string
          expected_calving_date: string | null
          id: string
          notes: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          cow_id: string
          created_at?: string
          created_by?: string | null
          event_date?: string
          event_type: string
          expected_calving_date?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
        }
        Update: {
          cow_id?: string
          created_at?: string
          created_by?: string | null
          event_date?: string
          event_type?: string
          expected_calving_date?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cow_events_cow_id_fkey"
            columns: ["cow_id"]
            isOneToOne: false
            referencedRelation: "cows"
            referencedColumns: ["id"]
          },
        ]
      }
      cows: {
        Row: {
          archive_notes: string | null
          archive_reason: string | null
          archived_at: string | null
          buyer_name: string | null
          cause: string | null
          created_at: string
          expected_calving_date: string | null
          id: string
          last_calving_date: string | null
          name: string
          restored_at: string | null
          sale_price: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          archive_notes?: string | null
          archive_reason?: string | null
          archived_at?: string | null
          buyer_name?: string | null
          cause?: string | null
          created_at?: string
          expected_calving_date?: string | null
          id?: string
          last_calving_date?: string | null
          name: string
          restored_at?: string | null
          sale_price?: number | null
          status?: string
        }
        Update: {
          archive_notes?: string | null
          archive_reason?: string | null
          archived_at?: string | null
          buyer_name?: string | null
          cause?: string | null
          created_at?: string
          expected_calving_date?: string | null
          id?: string
          last_calving_date?: string | null
          name?: string
          restored_at?: string | null
          sale_price?: number | null
          status?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          created_at: string
          id: string
          name: string
          notes: string | null
          phone: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          status?: string
        }
        Relationships: []
      }
      family_consumption: {
        Row: {
          consumption_date: string
          created_at: string
          entered_by: string
          id: string
          litres: number
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          consumption_date?: string
          created_at?: string
          entered_by: string
          id?: string
          litres: number
          notes?: string | null
        }
        Update: {
          consumption_date?: string
          created_at?: string
          entered_by?: string
          id?: string
          litres?: number
          notes?: string | null
        }
        Relationships: []
      }
      milk_records: {
        Row: {
          cow_id: string
          created_at: string
          entered_by: string
          evening_milk: number
          id: string
          midday_milk: number
          morning_milk: number
          record_date: string
          total_milk: number | null
        }
        ComputedFields: never
        Insert: {
          cow_id: string
          created_at?: string
          entered_by: string
          evening_milk?: number
          id?: string
          midday_milk?: number
          morning_milk?: number
          record_date: string
          total_milk?: never
        }
        Update: {
          cow_id?: string
          created_at?: string
          entered_by?: string
          evening_milk?: number
          id?: string
          midday_milk?: number
          morning_milk?: number
          record_date?: string
          total_milk?: never
        }
        Relationships: [
          {
            foreignKeyName: "milk_records_cow_id_fkey"
            columns: ["cow_id"]
            isOneToOne: false
            referencedRelation: "cows"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          browser: string | null
          created_at: string
          device: string | null
          email: string | null
          full_name: string | null
          id: string
          is_online: boolean
          last_activity_at: string | null
          last_login_at: string | null
          last_seen_at: string | null
          phone_number: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          browser?: string | null
          created_at?: string
          device?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          is_online?: boolean
          last_activity_at?: string | null
          last_login_at?: string | null
          last_seen_at?: string | null
          phone_number?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          browser?: string | null
          created_at?: string
          device?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          is_online?: boolean
          last_activity_at?: string | null
          last_login_at?: string | null
          last_seen_at?: string | null
          phone_number?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      report_deliveries: {
        Row: {
          attempt: number
          channel: string
          created_at: string
          generated_at: string | null
          id: string
          last_error: string | null
          pdf_path: string | null
          period_end: string
          period_start: string
          provider_message_id: string | null
          recipient: string
          report_type: string
          sent_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          channel: string
          created_at?: string
          generated_at?: string | null
          id?: string
          last_error?: string | null
          pdf_path?: string | null
          period_end: string
          period_start: string
          provider_message_id?: string | null
          recipient: string
          report_type: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempt?: number
          channel?: string
          created_at?: string
          generated_at?: string | null
          id?: string
          last_error?: string | null
          pdf_path?: string | null
          period_end?: string
          period_start?: string
          provider_message_id?: string | null
          recipient?: string
          report_type?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      sales: {
        Row: {
          created_at: string
          customer_id: string
          entered_by: string
          id: string
          litres: number
          notes: string | null
          price_per_litre: number
          sale_date: string
          total_amount: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          entered_by: string
          id?: string
          litres: number
          notes?: string | null
          price_per_litre: number
          sale_date?: string
          total_amount?: never
        }
        Update: {
          created_at?: string
          customer_id?: string
          entered_by?: string
          id?: string
          litres?: number
          notes?: string | null
          price_per_litre?: number
          sale_date?: string
          total_amount?: never
        }
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      profiles_public: {
        Row: {
          full_name: string | null
          id: string | null
        }
        ComputedFields: never
        Insert: {
          full_name?: string | null
          id?: string | null
        }
        Update: {
          full_name?: string | null
          id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      get_profile_names: {
        Args: { _ids: string[] }
        Returns: {
          full_name: string
          id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_user: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "member"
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
      app_role: ["admin", "member"],
    },
  },
} as const
