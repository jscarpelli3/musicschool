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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      automatic_payment_authorization_requests: {
        Row: {
          billing_account_id: string
          cancelled_at: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          expires_at: string
          id: string
          school_id: string
          status: string
          token_hash: string
        }
        Insert: {
          billing_account_id: string
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          school_id: string
          status?: string
          token_hash: string
        }
        Update: {
          billing_account_id?: string
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          school_id?: string
          status?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "automatic_payment_authorizati_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "automatic_payment_authorization_requests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_profile_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          metadata: Json
          school_id: string | null
        }
        Insert: {
          action: string
          actor_profile_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          metadata?: Json
          school_id?: string | null
        }
        Update: {
          action?: string
          actor_profile_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          metadata?: Json
          school_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_account_cancellation_overrides: {
        Row: {
          billing_account_id: string
          created_at: string
          created_by: string
          effective_from: string
          effective_until: string | null
          id: string
          private_reason: string
          refund_portal_mode: string | null
          school_id: string
          status: string
          timely_approval_mode: string | null
        }
        Insert: {
          billing_account_id: string
          created_at?: string
          created_by: string
          effective_from?: string
          effective_until?: string | null
          id?: string
          private_reason: string
          refund_portal_mode?: string | null
          school_id: string
          status?: string
          timely_approval_mode?: string | null
        }
        Update: {
          billing_account_id?: string
          created_at?: string
          created_by?: string
          effective_from?: string
          effective_until?: string | null
          id?: string
          private_reason?: string
          refund_portal_mode?: string | null
          school_id?: string
          status?: string
          timely_approval_mode?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_account_cancellation__school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_account_cancellation_overrides_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_account_pending_adjustments: {
        Row: {
          amount_cents: number
          billing_account_id: string
          billing_line_item_id: string | null
          created_at: string
          created_by: string
          description: string
          id: string
          kind: string
          school_id: string
          source_request_id: string
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          billing_account_id: string
          billing_line_item_id?: string | null
          created_at?: string
          created_by: string
          description: string
          id?: string
          kind: string
          school_id: string
          source_request_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          billing_account_id?: string
          billing_line_item_id?: string | null
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          kind?: string
          school_id?: string
          source_request_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_account_pending_adjus_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_account_pending_adjust_school_id_source_request_id_fkey"
            columns: ["school_id", "source_request_id"]
            isOneToOne: false
            referencedRelation: "lesson_change_current_decisions"
            referencedColumns: ["school_id", "request_id"]
          },
          {
            foreignKeyName: "billing_account_pending_adjust_school_id_source_request_id_fkey"
            columns: ["school_id", "source_request_id"]
            isOneToOne: false
            referencedRelation: "lesson_change_requests"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_account_pending_adjustments_billing_line_item_id_fkey"
            columns: ["billing_line_item_id"]
            isOneToOne: false
            referencedRelation: "billing_line_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_account_pending_adjustments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_account_pending_adjustments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_account_students: {
        Row: {
          billing_account_id: string
          created_at: string
          school_id: string
          student_id: string
        }
        Insert: {
          billing_account_id: string
          created_at?: string
          school_id: string
          student_id: string
        }
        Update: {
          billing_account_id?: string
          created_at?: string
          school_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_account_students_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_account_students_school_id_student_id_fkey"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "person_id"]
          },
        ]
      }
      billing_accounts: {
        Row: {
          billing_contact_person_id: string
          created_at: string
          id: string
          name: string
          school_id: string
          status: string
          stripe_customer_id: string | null
          updated_at: string
        }
        Insert: {
          billing_contact_person_id: string
          created_at?: string
          id?: string
          name: string
          school_id: string
          status?: string
          stripe_customer_id?: string | null
          updated_at?: string
        }
        Update: {
          billing_contact_person_id?: string
          created_at?: string
          id?: string
          name?: string
          school_id?: string
          status?: string
          stripe_customer_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_accounts_school_id_billing_contact_person_id_fkey"
            columns: ["school_id", "billing_contact_person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_accounts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_approval_events: {
        Row: {
          approval_request_id: string
          channel: string
          created_at: string
          event_type: string
          evidence: Json
          id: string
          school_id: string
        }
        Insert: {
          approval_request_id: string
          channel?: string
          created_at?: string
          event_type: string
          evidence?: Json
          id?: string
          school_id: string
        }
        Update: {
          approval_request_id?: string
          channel?: string
          created_at?: string
          event_type?: string
          evidence?: Json
          id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_approval_events_school_id_approval_request_id_fkey"
            columns: ["school_id", "approval_request_id"]
            isOneToOne: false
            referencedRelation: "billing_approval_requests"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_approval_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_approval_requests: {
        Row: {
          amount_cents: number
          approval_status: string
          approved_at: string | null
          billing_account_id: string
          billing_period_id: string | null
          cancelled_at: string | null
          collection_action: string
          created_at: string
          created_by: string | null
          currency: string
          expires_at: string
          id: string
          line_items: Json
          payment_status: string
          period_label: string
          rejected_at: string | null
          rejection_note: string | null
          rejection_reason_code: string | null
          request_version: number
          school_id: string
          stripe_payment_intent_id: string | null
          token_hash: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          approval_status?: string
          approved_at?: string | null
          billing_account_id: string
          billing_period_id?: string | null
          cancelled_at?: string | null
          collection_action?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          expires_at: string
          id?: string
          line_items: Json
          payment_status?: string
          period_label: string
          rejected_at?: string | null
          rejection_note?: string | null
          rejection_reason_code?: string | null
          request_version?: number
          school_id: string
          stripe_payment_intent_id?: string | null
          token_hash: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          approval_status?: string
          approved_at?: string | null
          billing_account_id?: string
          billing_period_id?: string | null
          cancelled_at?: string | null
          collection_action?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          expires_at?: string
          id?: string
          line_items?: Json
          payment_status?: string
          period_label?: string
          rejected_at?: string | null
          rejection_note?: string | null
          rejection_reason_code?: string | null
          request_version?: number
          school_id?: string
          stripe_payment_intent_id?: string | null
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_approval_requests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_approval_requests_period_fkey"
            columns: ["school_id", "billing_account_id", "billing_period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["school_id", "billing_account_id", "id"]
          },
          {
            foreignKeyName: "billing_approval_requests_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_approval_requests_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_collection_mandate_events: {
        Row: {
          channel: string
          event_type: string
          evidence: Json
          id: number
          mandate_id: string
          occurred_at: string
          school_id: string
        }
        Insert: {
          channel: string
          event_type: string
          evidence?: Json
          id?: never
          mandate_id: string
          occurred_at?: string
          school_id: string
        }
        Update: {
          channel?: string
          event_type?: string
          evidence?: Json
          id?: never
          mandate_id?: string
          occurred_at?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_collection_mandate_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_collection_mandate_events_school_id_mandate_id_fkey"
            columns: ["school_id", "mandate_id"]
            isOneToOne: false
            referencedRelation: "billing_collection_mandates"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      billing_collection_mandates: {
        Row: {
          accepted_at: string
          advance_notice_days: number
          billing_account_id: string
          channel: string
          created_at: string
          evidence: Json
          id: string
          mandate_type: string
          monthly_cap_cents: number | null
          payment_method_id: string
          revoked_at: string | null
          school_id: string
          scope: string
          source_approval_request_id: string | null
          source_authorization_request_id: string | null
          status: string
          superseded_at: string | null
          terms_sha256: string
          terms_text: string
          terms_version: string
          updated_at: string
        }
        Insert: {
          accepted_at: string
          advance_notice_days: number
          billing_account_id: string
          channel: string
          created_at?: string
          evidence?: Json
          id?: string
          mandate_type?: string
          monthly_cap_cents?: number | null
          payment_method_id: string
          revoked_at?: string | null
          school_id: string
          scope?: string
          source_approval_request_id?: string | null
          source_authorization_request_id?: string | null
          status?: string
          superseded_at?: string | null
          terms_sha256: string
          terms_text: string
          terms_version: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string
          advance_notice_days?: number
          billing_account_id?: string
          channel?: string
          created_at?: string
          evidence?: Json
          id?: string
          mandate_type?: string
          monthly_cap_cents?: number | null
          payment_method_id?: string
          revoked_at?: string | null
          school_id?: string
          scope?: string
          source_approval_request_id?: string | null
          source_authorization_request_id?: string | null
          status?: string
          superseded_at?: string | null
          terms_sha256?: string
          terms_text?: string
          terms_version?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_collection_mandates_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_collection_mandates_school_id_payment_method_id_bi_fkey"
            columns: ["school_id", "payment_method_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_payment_methods"
            referencedColumns: ["school_id", "id", "billing_account_id"]
          },
          {
            foreignKeyName: "billing_collection_mandates_school_id_source_approval_requ_fkey"
            columns: ["school_id", "source_approval_request_id"]
            isOneToOne: false
            referencedRelation: "billing_approval_requests"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_collection_mandates_source_authorization_fkey"
            columns: ["school_id", "source_authorization_request_id"]
            isOneToOne: false
            referencedRelation: "automatic_payment_authorization_requests"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      billing_line_items: {
        Row: {
          amount_cents: number | null
          billing_period_id: string
          billing_terms_id: string | null
          created_at: string
          created_by: string
          description: string
          id: string
          lesson_event_price_snapshot_id: string | null
          metadata: Json
          quantity: number
          school_id: string
          service_date: string | null
          source_id: string | null
          source_type: string
          unit_amount_cents: number
          updated_at: string
        }
        Insert: {
          amount_cents?: number | null
          billing_period_id: string
          billing_terms_id?: string | null
          created_at?: string
          created_by: string
          description: string
          id?: string
          lesson_event_price_snapshot_id?: string | null
          metadata?: Json
          quantity?: number
          school_id: string
          service_date?: string | null
          source_id?: string | null
          source_type: string
          unit_amount_cents: number
          updated_at?: string
        }
        Update: {
          amount_cents?: number | null
          billing_period_id?: string
          billing_terms_id?: string | null
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          lesson_event_price_snapshot_id?: string | null
          metadata?: Json
          quantity?: number
          school_id?: string
          service_date?: string | null
          source_id?: string | null
          source_type?: string
          unit_amount_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_line_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_line_items_school_id_billing_period_id_fkey"
            columns: ["school_id", "billing_period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_line_items_school_id_billing_terms_id_fkey"
            columns: ["school_id", "billing_terms_id"]
            isOneToOne: false
            referencedRelation: "lesson_series_billing_terms"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_line_items_school_id_lesson_event_price_snapshot_i_fkey"
            columns: ["school_id", "lesson_event_price_snapshot_id"]
            isOneToOne: false
            referencedRelation: "lesson_event_price_snapshots"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      billing_payment_methods: {
        Row: {
          billing_account_id: string
          brand: string | null
          created_at: string
          display_label: string
          exp_month: number | null
          exp_year: number | null
          id: string
          is_default: boolean
          last_four: string | null
          method_type: string
          provider_customer_id: string
          provider_payment_method_id: string
          school_id: string
          status: string
          updated_at: string
        }
        Insert: {
          billing_account_id: string
          brand?: string | null
          created_at?: string
          display_label: string
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          is_default?: boolean
          last_four?: string | null
          method_type: string
          provider_customer_id: string
          provider_payment_method_id: string
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          billing_account_id?: string
          brand?: string | null
          created_at?: string
          display_label?: string
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          is_default?: boolean
          last_four?: string | null
          method_type?: string
          provider_customer_id?: string
          provider_payment_method_id?: string
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_payment_methods_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_payment_methods_school_id_provider_customer_id_bil_fkey"
            columns: ["school_id", "provider_customer_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_provider_customers"
            referencedColumns: ["school_id", "id", "billing_account_id"]
          },
        ]
      }
      billing_periods: {
        Row: {
          amount_due_cents: number
          approved_at: string | null
          billing_account_id: string
          collection_method: string
          created_at: string
          created_by: string
          currency: string
          id: string
          label: string
          locked_at: string | null
          paid_at: string | null
          period_end: string
          period_start: string
          school_id: string
          status: string
          updated_at: string
          voided_at: string | null
        }
        Insert: {
          amount_due_cents?: number
          approved_at?: string | null
          billing_account_id: string
          collection_method?: string
          created_at?: string
          created_by: string
          currency: string
          id?: string
          label: string
          locked_at?: string | null
          paid_at?: string | null
          period_end: string
          period_start: string
          school_id: string
          status?: string
          updated_at?: string
          voided_at?: string | null
        }
        Update: {
          amount_due_cents?: number
          approved_at?: string | null
          billing_account_id?: string
          collection_method?: string
          created_at?: string
          created_by?: string
          currency?: string
          id?: string
          label?: string
          locked_at?: string | null
          paid_at?: string | null
          period_end?: string
          period_start?: string
          school_id?: string
          status?: string
          updated_at?: string
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_periods_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_periods_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      billing_provider_customers: {
        Row: {
          billing_account_id: string
          created_at: string
          email: string | null
          id: string
          last_synced_at: string | null
          payment_connection_id: string
          provider_customer_id: string
          school_id: string
          status: string
          updated_at: string
        }
        Insert: {
          billing_account_id: string
          created_at?: string
          email?: string | null
          id?: string
          last_synced_at?: string | null
          payment_connection_id: string
          provider_customer_id: string
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          billing_account_id?: string
          created_at?: string
          email?: string | null
          id?: string
          last_synced_at?: string | null
          payment_connection_id?: string
          provider_customer_id?: string
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_provider_customers_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "billing_provider_customers_school_id_payment_connection_id_fkey"
            columns: ["school_id", "payment_connection_id"]
            isOneToOne: false
            referencedRelation: "school_payment_connections"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      cancellation_policy_outcomes: {
        Row: {
          adjustment_amount_cents: number
          adjustment_kind: string
          calendar_action: string
          created_at: string
          expiration_anchor: string | null
          expiration_days: number | null
          family_guidance: string
          fixed_replacement_minutes: number | null
          id: string
          original_charge_treatment: string
          owner_review_required: boolean
          policy_version_id: string
          replacement_kind: string
          replacement_minutes_rule: string | null
          scenario: string
          school_id: string
          service_outcome: string
          teacher_constraint: string
          timing_bucket: string
          transferable_within_account: boolean
        }
        Insert: {
          adjustment_amount_cents?: number
          adjustment_kind?: string
          calendar_action: string
          created_at?: string
          expiration_anchor?: string | null
          expiration_days?: number | null
          family_guidance: string
          fixed_replacement_minutes?: number | null
          id?: string
          original_charge_treatment: string
          owner_review_required?: boolean
          policy_version_id: string
          replacement_kind: string
          replacement_minutes_rule?: string | null
          scenario: string
          school_id: string
          service_outcome: string
          teacher_constraint?: string
          timing_bucket: string
          transferable_within_account?: boolean
        }
        Update: {
          adjustment_amount_cents?: number
          adjustment_kind?: string
          calendar_action?: string
          created_at?: string
          expiration_anchor?: string | null
          expiration_days?: number | null
          family_guidance?: string
          fixed_replacement_minutes?: number | null
          id?: string
          original_charge_treatment?: string
          owner_review_required?: boolean
          policy_version_id?: string
          replacement_kind?: string
          replacement_minutes_rule?: string | null
          scenario?: string
          school_id?: string
          service_outcome?: string
          teacher_constraint?: string
          timing_bucket?: string
          transferable_within_account?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "cancellation_policy_outcomes_school_id_policy_version_id_fkey"
            columns: ["school_id", "policy_version_id"]
            isOneToOne: false
            referencedRelation: "school_policy_versions"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      cancellation_policy_rules: {
        Row: {
          late_cancel_disposition: string
          late_fee_timing: string
          late_lesson_resolution: string
          late_request_guidance: string
          late_reschedule_fee_cents: number
          max_self_service_reschedules: number | null
          must_keep_assigned_teacher: boolean
          no_show_disposition: string
          policy_version_id: string
          replacement_window_days: number | null
          student_cancel_cutoff_hours: number
          student_reschedule_cutoff_hours: number
          teacher_cancel_disposition: string
          timely_cancel_disposition: string
          timely_request_guidance: string
        }
        Insert: {
          late_cancel_disposition?: string
          late_fee_timing?: string
          late_lesson_resolution?: string
          late_request_guidance?: string
          late_reschedule_fee_cents?: number
          max_self_service_reschedules?: number | null
          must_keep_assigned_teacher?: boolean
          no_show_disposition?: string
          policy_version_id: string
          replacement_window_days?: number | null
          student_cancel_cutoff_hours?: number
          student_reschedule_cutoff_hours?: number
          teacher_cancel_disposition?: string
          timely_cancel_disposition?: string
          timely_request_guidance?: string
        }
        Update: {
          late_cancel_disposition?: string
          late_fee_timing?: string
          late_lesson_resolution?: string
          late_request_guidance?: string
          late_reschedule_fee_cents?: number
          max_self_service_reschedules?: number | null
          must_keep_assigned_teacher?: boolean
          no_show_disposition?: string
          policy_version_id?: string
          replacement_window_days?: number | null
          student_cancel_cutoff_hours?: number
          student_reschedule_cutoff_hours?: number
          teacher_cancel_disposition?: string
          timely_cancel_disposition?: string
          timely_request_guidance?: string
        }
        Relationships: [
          {
            foreignKeyName: "cancellation_policy_rules_policy_version_id_fkey"
            columns: ["policy_version_id"]
            isOneToOne: true
            referencedRelation: "school_policy_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      domain_events: {
        Row: {
          actor_profile_id: string | null
          actor_role: string | null
          causation_id: string | null
          correlation_id: string
          entity_id: string
          entity_type: string
          event_type: string
          id: string
          occurred_at: string
          payload: Json
          school_id: string
          source: string
        }
        Insert: {
          actor_profile_id?: string | null
          actor_role?: string | null
          causation_id?: string | null
          correlation_id?: string
          entity_id: string
          entity_type: string
          event_type: string
          id?: string
          occurred_at?: string
          payload?: Json
          school_id: string
          source: string
        }
        Update: {
          actor_profile_id?: string | null
          actor_role?: string | null
          causation_id?: string | null
          correlation_id?: string
          entity_id?: string
          entity_type?: string
          event_type?: string
          id?: string
          occurred_at?: string
          payload?: Json
          school_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "domain_events_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "domain_events_causation_id_fkey"
            columns: ["causation_id"]
            isOneToOne: false
            referencedRelation: "domain_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "domain_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      early_access_signups: {
        Row: {
          consented_at: string
          created_at: string
          email: string
          id: string
          name: string | null
          school_name: string | null
          source: string
          status: string
          updated_at: string
        }
        Insert: {
          consented_at?: string
          created_at?: string
          email: string
          id?: string
          name?: string | null
          school_name?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          consented_at?: string
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          school_name?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_deliveries: {
        Row: {
          accepted_at: string | null
          approval_request_id: string
          attempt_number: number
          billing_account_id: string
          body_sha256: string
          created_at: string
          created_by: string | null
          delivered_at: string | null
          failed_at: string | null
          from_address: string
          id: string
          idempotency_key: string
          message_kind: string
          provider: string
          provider_email_id: string | null
          provider_error_code: string | null
          provider_error_message: string | null
          recipient_email: string
          school_id: string
          sent_at: string | null
          status: string
          subject: string
          template_version: number
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          approval_request_id: string
          attempt_number?: number
          billing_account_id: string
          body_sha256: string
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          failed_at?: string | null
          from_address: string
          id?: string
          idempotency_key: string
          message_kind: string
          provider?: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          provider_error_message?: string | null
          recipient_email: string
          school_id: string
          sent_at?: string | null
          status?: string
          subject: string
          template_version?: number
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          approval_request_id?: string
          attempt_number?: number
          billing_account_id?: string
          body_sha256?: string
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          failed_at?: string | null
          from_address?: string
          id?: string
          idempotency_key?: string
          message_kind?: string
          provider?: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          provider_error_message?: string | null
          recipient_email?: string
          school_id?: string
          sent_at?: string | null
          status?: string
          subject?: string
          template_version?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_deliveries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_deliveries_school_id_approval_request_id_fkey"
            columns: ["school_id", "approval_request_id"]
            isOneToOne: false
            referencedRelation: "billing_approval_requests"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "email_deliveries_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      email_delivery_events: {
        Row: {
          delivery_id: string | null
          event_type: string
          id: number
          occurred_at: string
          provider: string
          provider_email_id: string
          provider_event_id: string
          received_at: string
          recipient_email: string | null
        }
        Insert: {
          delivery_id?: string | null
          event_type: string
          id?: never
          occurred_at: string
          provider?: string
          provider_email_id: string
          provider_event_id: string
          received_at?: string
          recipient_email?: string | null
        }
        Update: {
          delivery_id?: string | null
          event_type?: string
          id?: never
          occurred_at?: string
          provider?: string
          provider_email_id?: string
          provider_event_id?: string
          received_at?: string
          recipient_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_delivery_events_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "email_deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      email_suppressions: {
        Row: {
          created_at: string
          provider: string
          provider_event_id: string
          reason: string
          recipient_email: string
          suppressed_at: string
        }
        Insert: {
          created_at?: string
          provider?: string
          provider_event_id: string
          reason: string
          recipient_email: string
          suppressed_at: string
        }
        Update: {
          created_at?: string
          provider?: string
          provider_event_id?: string
          reason?: string
          recipient_email?: string
          suppressed_at?: string
        }
        Relationships: []
      }
      invoice_settlement_entries: {
        Row: {
          amount_cents: number
          billing_account_id: string
          billing_period_id: string
          created_at: string
          created_by: string
          currency: string
          entry_type: string
          id: string
          method: string | null
          note: string | null
          occurred_at: string
          reference: string | null
          school_id: string
          source_entry_id: string | null
        }
        Insert: {
          amount_cents: number
          billing_account_id: string
          billing_period_id: string
          created_at?: string
          created_by: string
          currency: string
          entry_type: string
          id?: string
          method?: string | null
          note?: string | null
          occurred_at: string
          reference?: string | null
          school_id: string
          source_entry_id?: string | null
        }
        Update: {
          amount_cents?: number
          billing_account_id?: string
          billing_period_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          entry_type?: string
          id?: string
          method?: string | null
          note?: string | null
          occurred_at?: string
          reference?: string | null
          school_id?: string
          source_entry_id?: string | null
        }
        Relationships: []
      }
      invoice_checkout_requests: {
        Row: {
          amount_cents: number
          approval_request_id: string
          billing_account_id: string
          billing_period_id: string
          checkout_url: string | null
          completed_at: string | null
          created_at: string
          currency: string
          expires_at: string
          id: string
          payment_attempt_id: string
          payment_connection_id: string
          provider_checkout_session_id: string | null
          provider_customer_id: string
          school_id: string
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          approval_request_id: string
          billing_account_id: string
          billing_period_id: string
          checkout_url?: string | null
          completed_at?: string | null
          created_at?: string
          currency: string
          expires_at: string
          id?: string
          payment_attempt_id: string
          payment_connection_id: string
          provider_checkout_session_id?: string | null
          provider_customer_id: string
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          approval_request_id?: string
          billing_account_id?: string
          billing_period_id?: string
          checkout_url?: string | null
          completed_at?: string | null
          created_at?: string
          currency?: string
          expires_at?: string
          id?: string
          payment_attempt_id?: string
          payment_connection_id?: string
          provider_checkout_session_id?: string | null
          provider_customer_id?: string
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      lesson_accounting_overrides: {
        Row: {
          created_at: string
          decision_revision_id: string | null
          disposition: string
          lesson_event_id: string
          reason_code: string
          request_decision_id: string | null
          school_id: string
        }
        Insert: {
          created_at?: string
          decision_revision_id?: string | null
          disposition: string
          lesson_event_id: string
          reason_code?: string
          request_decision_id?: string | null
          school_id: string
        }
        Update: {
          created_at?: string
          decision_revision_id?: string | null
          disposition?: string
          lesson_event_id?: string
          reason_code?: string
          request_decision_id?: string | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_accounting_overrides_request_decision_id_fkey"
            columns: ["request_decision_id"]
            isOneToOne: true
            referencedRelation: "lesson_change_request_decisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_accounting_overrides_school_id_decision_revision_id_fkey"
            columns: ["school_id", "decision_revision_id"]
            isOneToOne: false
            referencedRelation: "lesson_change_decision_revisions"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_accounting_overrides_school_id_lesson_event_id_fkey"
            columns: ["school_id", "lesson_event_id"]
            isOneToOne: false
            referencedRelation: "lesson_events"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      lesson_change_decision_revisions: {
        Row: {
          actual_outcome_snapshot: Json
          adjustment_actions: Json
          beneficiary_student_id: string | null
          calendar_action: string
          correlation_id: string
          created_at: string
          decided_at: string
          decided_by: string | null
          decision_source: string
          expires_at: string | null
          id: string
          initiated_by_auth_user_id: string | null
          internal_reason: string | null
          is_policy_override: boolean
          legacy_decision_id: string | null
          original_charge_treatment: string
          payer_summary: string
          policy_outcome_id: string | null
          policy_snapshot: Json
          refund_action: string
          replacement_kind: string
          replacement_minutes: number | null
          replacement_teacher_id: string | null
          request_disposition: string
          request_id: string
          revision_number: number
          school_id: string
          service_outcome: string
          supersedes_revision_id: string | null
          teacher_constraint: string
          transferable_within_account: boolean
        }
        Insert: {
          actual_outcome_snapshot?: Json
          adjustment_actions?: Json
          beneficiary_student_id?: string | null
          calendar_action: string
          correlation_id?: string
          created_at?: string
          decided_at: string
          decided_by?: string | null
          decision_source?: string
          expires_at?: string | null
          id?: string
          initiated_by_auth_user_id?: string | null
          internal_reason?: string | null
          is_policy_override?: boolean
          legacy_decision_id?: string | null
          original_charge_treatment: string
          payer_summary: string
          policy_outcome_id?: string | null
          policy_snapshot?: Json
          refund_action?: string
          replacement_kind: string
          replacement_minutes?: number | null
          replacement_teacher_id?: string | null
          request_disposition: string
          request_id: string
          revision_number: number
          school_id: string
          service_outcome: string
          supersedes_revision_id?: string | null
          teacher_constraint?: string
          transferable_within_account?: boolean
        }
        Update: {
          actual_outcome_snapshot?: Json
          adjustment_actions?: Json
          beneficiary_student_id?: string | null
          calendar_action?: string
          correlation_id?: string
          created_at?: string
          decided_at?: string
          decided_by?: string | null
          decision_source?: string
          expires_at?: string | null
          id?: string
          initiated_by_auth_user_id?: string | null
          internal_reason?: string | null
          is_policy_override?: boolean
          legacy_decision_id?: string | null
          original_charge_treatment?: string
          payer_summary?: string
          policy_outcome_id?: string | null
          policy_snapshot?: Json
          refund_action?: string
          replacement_kind?: string
          replacement_minutes?: number | null
          replacement_teacher_id?: string | null
          request_disposition?: string
          request_id?: string
          revision_number?: number
          school_id?: string
          service_outcome?: string
          supersedes_revision_id?: string | null
          teacher_constraint?: string
          transferable_within_account?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "lesson_change_decision_revisi_school_id_beneficiary_studen_fkey"
            columns: ["school_id", "beneficiary_student_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_change_decision_revisi_school_id_replacement_teache_fkey"
            columns: ["school_id", "replacement_teacher_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_change_decision_revisi_school_id_supersedes_revisio_fkey"
            columns: ["school_id", "supersedes_revision_id"]
            isOneToOne: false
            referencedRelation: "lesson_change_decision_revisions"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_change_decision_revisio_school_id_policy_outcome_id_fkey"
            columns: ["school_id", "policy_outcome_id"]
            isOneToOne: false
            referencedRelation: "cancellation_policy_outcomes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_change_decision_revisions_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_change_decision_revisions_legacy_decision_id_fkey"
            columns: ["legacy_decision_id"]
            isOneToOne: true
            referencedRelation: "lesson_change_request_decisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_change_decision_revisions_school_id_request_id_fkey"
            columns: ["school_id", "request_id"]
            isOneToOne: false
            referencedRelation: "lesson_change_current_decisions"
            referencedColumns: ["school_id", "request_id"]
          },
          {
            foreignKeyName: "lesson_change_decision_revisions_school_id_request_id_fkey"
            columns: ["school_id", "request_id"]
            isOneToOne: false
            referencedRelation: "lesson_change_requests"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      lesson_change_request_decisions: {
        Row: {
          accounting_disposition: string | null
          adjustment_amount_cents: number
          adjustment_kind: string | null
          decided_at: string
          decided_by: string
          decision: string
          id: string
          is_policy_override: boolean
          lesson_resolution: string | null
          policy_adjustment_amount_cents: number
          policy_lesson_resolution: string | null
          reason: string | null
          request_id: string
          school_id: string
        }
        Insert: {
          accounting_disposition?: string | null
          adjustment_amount_cents?: number
          adjustment_kind?: string | null
          decided_at?: string
          decided_by: string
          decision: string
          id?: string
          is_policy_override?: boolean
          lesson_resolution?: string | null
          policy_adjustment_amount_cents?: number
          policy_lesson_resolution?: string | null
          reason?: string | null
          request_id: string
          school_id: string
        }
        Update: {
          accounting_disposition?: string | null
          adjustment_amount_cents?: number
          adjustment_kind?: string | null
          decided_at?: string
          decided_by?: string
          decision?: string
          id?: string
          is_policy_override?: boolean
          lesson_resolution?: string | null
          policy_adjustment_amount_cents?: number
          policy_lesson_resolution?: string | null
          reason?: string | null
          request_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_change_request_decisions_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_change_request_decisions_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "lesson_change_current_decisions"
            referencedColumns: ["request_id"]
          },
          {
            foreignKeyName: "lesson_change_request_decisions_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "lesson_change_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_change_request_decisions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_change_requests: {
        Row: {
          accounting_state: string
          billing_account_id: string
          created_at: string
          current_decision_revision_id: string | null
          cutoff_hours: number
          id: string
          lesson_event_id: string
          lesson_starts_at_snapshot: string
          origin_kind: string
          policy_disposition: string
          policy_guidance: string
          policy_outcome_id: string
          policy_version_id: string
          request_note: string | null
          request_type: string
          scenario: string
          requested_at: string
          requested_resolution: string
          requester_auth_user_id: string
          requester_email: string
          school_id: string
          status: string
          updated_at: string
          within_policy_window: boolean
        }
        Insert: {
          accounting_state: string
          billing_account_id: string
          created_at?: string
          current_decision_revision_id?: string | null
          cutoff_hours: number
          id?: string
          lesson_event_id: string
          lesson_starts_at_snapshot: string
          origin_kind?: string
          policy_disposition: string
          policy_guidance: string
          policy_outcome_id?: string
          policy_version_id: string
          request_note?: string | null
          request_type: string
          scenario?: string
          requested_at?: string
          requested_resolution: string
          requester_auth_user_id: string
          requester_email: string
          school_id: string
          status?: string
          updated_at?: string
          within_policy_window: boolean
        }
        Update: {
          accounting_state?: string
          billing_account_id?: string
          created_at?: string
          current_decision_revision_id?: string | null
          cutoff_hours?: number
          id?: string
          lesson_event_id?: string
          lesson_starts_at_snapshot?: string
          origin_kind?: string
          policy_disposition?: string
          policy_guidance?: string
          policy_outcome_id?: string
          policy_version_id?: string
          request_note?: string | null
          request_type?: string
          scenario?: string
          requested_at?: string
          requested_resolution?: string
          requester_auth_user_id?: string
          requester_email?: string
          school_id?: string
          status?: string
          updated_at?: string
          within_policy_window?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "lesson_change_requests_current_revision_fk"
            columns: ["school_id", "current_decision_revision_id"]
            isOneToOne: false
            referencedRelation: "lesson_change_decision_revisions"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_change_requests_policy_outcome_fk"
            columns: ["school_id", "policy_outcome_id"]
            isOneToOne: false
            referencedRelation: "cancellation_policy_outcomes"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_change_requests_policy_version_id_fkey"
            columns: ["policy_version_id"]
            isOneToOne: false
            referencedRelation: "school_policy_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_change_requests_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_change_requests_school_id_lesson_event_id_fkey"
            columns: ["school_id", "lesson_event_id"]
            isOneToOne: false
            referencedRelation: "lesson_events"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      lesson_created_email_outbox: {
        Row: {
          accepted_at: string | null
          attempt_count: number
          claimed_at: string | null
          created_at: string
          delivered_at: string | null
          entity_id: string
          entity_type: string
          failed_at: string | null
          id: string
          idempotency_key: string
          message_text: string
          provider_email_id: string | null
          provider_error_code: string | null
          provider_error_message: string | null
          recipient_email: string
          school_id: string
          status: string
          subject: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          attempt_count?: number
          claimed_at?: string | null
          created_at?: string
          delivered_at?: string | null
          entity_id: string
          entity_type: string
          failed_at?: string | null
          id?: string
          idempotency_key: string
          message_text: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          provider_error_message?: string | null
          recipient_email: string
          school_id: string
          status?: string
          subject: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          attempt_count?: number
          claimed_at?: string | null
          created_at?: string
          delivered_at?: string | null
          entity_id?: string
          entity_type?: string
          failed_at?: string | null
          id?: string
          idempotency_key?: string
          message_text?: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          provider_error_message?: string | null
          recipient_email?: string
          school_id?: string
          status?: string
          subject?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_created_email_outbox_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_created_email_outbox_school_id_teacher_id_fkey"
            columns: ["school_id", "teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["school_id", "person_id"]
          },
        ]
      }
      lesson_event_changes: {
        Row: {
          actor_profile_id: string | null
          actor_role: string
          change_type: string
          counted_toward_self_service_limit: boolean
          created_at: string
          id: string
          lesson_event_id: string
          new_values: Json
          policy_result: string
          policy_version_id: string | null
          previous_values: Json
          reason: string
          reason_code: string | null
          school_id: string
          source: string
        }
        Insert: {
          actor_profile_id?: string | null
          actor_role: string
          change_type: string
          counted_toward_self_service_limit?: boolean
          created_at?: string
          id?: string
          lesson_event_id: string
          new_values: Json
          policy_result: string
          policy_version_id?: string | null
          previous_values: Json
          reason: string
          reason_code?: string | null
          school_id: string
          source: string
        }
        Update: {
          actor_profile_id?: string | null
          actor_role?: string
          change_type?: string
          counted_toward_self_service_limit?: boolean
          created_at?: string
          id?: string
          lesson_event_id?: string
          new_values?: Json
          policy_result?: string
          policy_version_id?: string | null
          previous_values?: Json
          reason?: string
          reason_code?: string | null
          school_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_event_changes_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_event_changes_policy_version_id_fkey"
            columns: ["policy_version_id"]
            isOneToOne: false
            referencedRelation: "school_policy_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_event_changes_school_id_lesson_event_id_fkey"
            columns: ["school_id", "lesson_event_id"]
            isOneToOne: false
            referencedRelation: "lesson_events"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      lesson_event_price_snapshots: {
        Row: {
          amount_cents: number
          billing_mode: string
          billing_service_date: string
          billing_timing: string
          captured_at: string
          currency: string
          id: string
          lesson_event_id: string
          offering_name: string
          school_id: string
          series_billing_terms_id: string | null
          source_product_id: string
        }
        Insert: {
          amount_cents: number
          billing_mode: string
          billing_service_date: string
          billing_timing?: string
          captured_at?: string
          currency: string
          id?: string
          lesson_event_id: string
          offering_name: string
          school_id: string
          series_billing_terms_id?: string | null
          source_product_id: string
        }
        Update: {
          amount_cents?: number
          billing_mode?: string
          billing_service_date?: string
          billing_timing?: string
          captured_at?: string
          currency?: string
          id?: string
          lesson_event_id?: string
          offering_name?: string
          school_id?: string
          series_billing_terms_id?: string | null
          source_product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_event_price_snapshots_school_id_lesson_event_id_fkey"
            columns: ["school_id", "lesson_event_id"]
            isOneToOne: false
            referencedRelation: "lesson_events"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_event_price_snapshots_school_id_series_billing_term_fkey"
            columns: ["school_id", "series_billing_terms_id"]
            isOneToOne: false
            referencedRelation: "lesson_series_billing_terms"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_event_price_snapshots_school_id_source_product_id_fkey"
            columns: ["school_id", "source_product_id"]
            isOneToOne: false
            referencedRelation: "service_products"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      lesson_events: {
        Row: {
          actual_ends_at: string | null
          actual_place_id: string | null
          actual_starts_at: string | null
          cancellation_timing: string | null
          created_at: string
          created_by: string
          ends_at: string
          exception_reason: string | null
          family_notes: string | null
          id: string
          instrument_id: string | null
          is_series_exception: boolean
          lesson_series_id: string | null
          notes: string | null
          outcome: string | null
          place_id: string
          product_id: string
          reschedule_allowed: boolean
          reschedule_blocked_reason: string | null
          reschedule_reason_code: string | null
          reschedule_reason_detail: string | null
          rescheduled_to_event_id: string | null
          school_id: string
          service_location_id: string | null
          service_entitlement_id: string | null
          staff_notes: string | null
          starts_at: string
          status: string
          student_id: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          actual_ends_at?: string | null
          actual_place_id?: string | null
          actual_starts_at?: string | null
          cancellation_timing?: string | null
          created_at?: string
          created_by: string
          ends_at: string
          exception_reason?: string | null
          family_notes?: string | null
          id?: string
          instrument_id?: string | null
          is_series_exception?: boolean
          lesson_series_id?: string | null
          notes?: string | null
          outcome?: string | null
          place_id: string
          product_id: string
          reschedule_allowed?: boolean
          reschedule_blocked_reason?: string | null
          reschedule_reason_code?: string | null
          reschedule_reason_detail?: string | null
          rescheduled_to_event_id?: string | null
          school_id: string
          service_location_id?: string | null
          service_entitlement_id?: string | null
          staff_notes?: string | null
          starts_at: string
          status?: string
          student_id: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          actual_ends_at?: string | null
          actual_place_id?: string | null
          actual_starts_at?: string | null
          cancellation_timing?: string | null
          created_at?: string
          created_by?: string
          ends_at?: string
          exception_reason?: string | null
          family_notes?: string | null
          id?: string
          instrument_id?: string | null
          is_series_exception?: boolean
          lesson_series_id?: string | null
          notes?: string | null
          outcome?: string | null
          place_id?: string
          product_id?: string
          reschedule_allowed?: boolean
          reschedule_blocked_reason?: string | null
          reschedule_reason_code?: string | null
          reschedule_reason_detail?: string | null
          rescheduled_to_event_id?: string | null
          school_id?: string
          service_location_id?: string | null
          service_entitlement_id?: string | null
          staff_notes?: string | null
          starts_at?: string
          status?: string
          student_id?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_events_rescheduled_to_event_id_fkey"
            columns: ["rescheduled_to_event_id"]
            isOneToOne: false
            referencedRelation: "lesson_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_events_school_id_actual_place_id_fkey"
            columns: ["school_id", "actual_place_id"]
            isOneToOne: false
            referencedRelation: "lesson_places"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_events_school_id_instrument_id_fkey"
            columns: ["school_id", "instrument_id"]
            isOneToOne: false
            referencedRelation: "school_instruments"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_events_school_id_lesson_series_id_fkey"
            columns: ["school_id", "lesson_series_id"]
            isOneToOne: false
            referencedRelation: "lesson_series"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_events_school_id_product_id_fkey"
            columns: ["school_id", "product_id"]
            isOneToOne: false
            referencedRelation: "service_products"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_events_school_service_location_fkey"
            columns: ["school_id", "service_location_id"]
            isOneToOne: false
            referencedRelation: "family_service_locations"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_events_school_id_service_entitlement_id_fkey"
            columns: ["school_id", "service_entitlement_id"]
            isOneToOne: false
            referencedRelation: "lesson_service_entitlements"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_events_school_id_student_id_fkey"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "person_id"]
          },
          {
            foreignKeyName: "lesson_events_school_id_teacher_id_fkey"
            columns: ["school_id", "teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["school_id", "person_id"]
          },
          {
            foreignKeyName: "lesson_events_school_place_fkey"
            columns: ["school_id", "place_id"]
            isOneToOne: false
            referencedRelation: "lesson_places"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      lesson_payment_requests: {
        Row: {
          amount_cents: number
          billing_account_id: string
          checkout_url: string | null
          created_at: string
          currency: string
          expires_at: string
          id: string
          initiated_by: string
          lesson_event_id: string
          lesson_event_price_snapshot_id: string
          payment_connection_id: string
          provider_charge_id: string | null
          provider_checkout_session_id: string | null
          provider_payment_intent_id: string | null
          school_id: string
          status: string
          succeeded_at: string | null
          updated_at: string
        }
        Insert: {
          amount_cents: number
          billing_account_id: string
          checkout_url?: string | null
          created_at?: string
          currency: string
          expires_at: string
          id?: string
          initiated_by: string
          lesson_event_id: string
          lesson_event_price_snapshot_id: string
          payment_connection_id: string
          provider_charge_id?: string | null
          provider_checkout_session_id?: string | null
          provider_payment_intent_id?: string | null
          school_id: string
          status?: string
          succeeded_at?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          billing_account_id?: string
          checkout_url?: string | null
          created_at?: string
          currency?: string
          expires_at?: string
          id?: string
          initiated_by?: string
          lesson_event_id?: string
          lesson_event_price_snapshot_id?: string
          payment_connection_id?: string
          provider_charge_id?: string | null
          provider_checkout_session_id?: string | null
          provider_payment_intent_id?: string | null
          school_id?: string
          status?: string
          succeeded_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      family_service_locations: {
        Row: {
          access_notes: string | null
          address_line_1: string | null
          address_line_2: string | null
          billing_account_id: string
          city: string | null
          created_at: string
          created_by: string
          id: string
          label: string
          mode: string
          postal_code: string | null
          region: string | null
          school_id: string
          status: string
          updated_at: string
        }
        Insert: {
          access_notes?: string | null
          address_line_1?: string | null
          address_line_2?: string | null
          billing_account_id: string
          city?: string | null
          created_at?: string
          created_by: string
          id?: string
          label?: string
          mode?: string
          postal_code?: string | null
          region?: string | null
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          access_notes?: string | null
          address_line_1?: string | null
          address_line_2?: string | null
          billing_account_id?: string
          city?: string | null
          created_at?: string
          created_by?: string
          id?: string
          label?: string
          mode?: string
          postal_code?: string | null
          region?: string | null
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_service_locations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_service_locations_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      lesson_places: {
        Row: {
          created_at: string
          created_by: string
          details: string | null
          id: string
          kind: string
          name: string
          school_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          details?: string | null
          id?: string
          kind?: string
          name: string
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          details?: string | null
          id?: string
          kind?: string
          name?: string
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_places_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_places_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_proposal_email_outbox: {
        Row: {
          accepted_at: string | null
          created_at: string
          delivered_at: string | null
          failed_at: string | null
          id: string
          idempotency_key: string
          message_text: string
          proposal_id: string
          provider_email_id: string | null
          provider_error_code: string | null
          provider_error_message: string | null
          recipient_email: string
          school_id: string
          status: string
          subject: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          delivered_at?: string | null
          failed_at?: string | null
          id?: string
          idempotency_key: string
          message_text: string
          proposal_id: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          provider_error_message?: string | null
          recipient_email: string
          school_id: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          delivered_at?: string | null
          failed_at?: string | null
          id?: string
          idempotency_key?: string
          message_text?: string
          proposal_id?: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          provider_error_message?: string | null
          recipient_email?: string
          school_id?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_proposal_email_outbox_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "lesson_schedule_proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_proposal_email_outbox_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_request_email_outbox: {
        Row: {
          accepted_at: string | null
          created_at: string
          delivered_at: string | null
          failed_at: string | null
          id: string
          idempotency_key: string
          message_text: string
          provider_email_id: string | null
          provider_error_code: string | null
          provider_error_message: string | null
          recipient_email: string
          recipient_kind: string
          request_id: string
          school_id: string
          status: string
          subject: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          delivered_at?: string | null
          failed_at?: string | null
          id?: string
          idempotency_key: string
          message_text: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          provider_error_message?: string | null
          recipient_email: string
          recipient_kind: string
          request_id: string
          school_id: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          delivered_at?: string | null
          failed_at?: string | null
          id?: string
          idempotency_key?: string
          message_text?: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          provider_error_message?: string | null
          recipient_email?: string
          recipient_kind?: string
          request_id?: string
          school_id?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_request_email_outbox_school_id_request_id_fkey"
            columns: ["school_id", "request_id"]
            isOneToOne: false
            referencedRelation: "lesson_change_current_decisions"
            referencedColumns: ["school_id", "request_id"]
          },
          {
            foreignKeyName: "lesson_request_email_outbox_school_id_request_id_fkey"
            columns: ["school_id", "request_id"]
            isOneToOne: false
            referencedRelation: "lesson_change_requests"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      lesson_schedule_proposals: {
        Row: {
          applied_entity_id: string | null
          applied_entity_type: string | null
          created_at: string
          created_by: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          ends_on: string | null
          id: string
          instrument_id: string | null
          lesson_event_id: string | null
          notes: string | null
          original_ends_at: string | null
          original_starts_at: string | null
          place_id: string
          product_id: string
          proposal_kind: string
          proposed_ends_at: string
          proposed_local_start: string
          proposed_starts_at: string
          reason: string
          reason_code: string | null
          reason_detail: string | null
          replaces_proposal_id: string | null
          schedule_type: string
          school_id: string
          service_entitlement_id: string | null
          status: string
          student_id: string
          superseded_by_proposal_id: string | null
          teacher_id: string
          updated_at: string
        }
        Insert: {
          applied_entity_id?: string | null
          applied_entity_type?: string | null
          created_at?: string
          created_by: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          ends_on?: string | null
          id?: string
          instrument_id?: string | null
          lesson_event_id?: string | null
          notes?: string | null
          original_ends_at?: string | null
          original_starts_at?: string | null
          place_id: string
          product_id: string
          proposal_kind?: string
          proposed_ends_at: string
          proposed_local_start: string
          proposed_starts_at: string
          reason: string
          reason_code?: string | null
          reason_detail?: string | null
          replaces_proposal_id?: string | null
          schedule_type: string
          school_id: string
          service_entitlement_id?: string | null
          status?: string
          student_id: string
          superseded_by_proposal_id?: string | null
          teacher_id: string
          updated_at?: string
        }
        Update: {
          applied_entity_id?: string | null
          applied_entity_type?: string | null
          created_at?: string
          created_by?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          ends_on?: string | null
          id?: string
          instrument_id?: string | null
          lesson_event_id?: string | null
          notes?: string | null
          original_ends_at?: string | null
          original_starts_at?: string | null
          place_id?: string
          product_id?: string
          proposal_kind?: string
          proposed_ends_at?: string
          proposed_local_start?: string
          proposed_starts_at?: string
          reason?: string
          reason_code?: string | null
          reason_detail?: string | null
          replaces_proposal_id?: string | null
          schedule_type?: string
          school_id?: string
          service_entitlement_id?: string | null
          status?: string
          student_id?: string
          superseded_by_proposal_id?: string | null
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_schedule_proposals_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_schedule_proposals_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_schedule_proposals_replaces_proposal_id_fkey"
            columns: ["replaces_proposal_id"]
            isOneToOne: false
            referencedRelation: "lesson_schedule_proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_schedule_proposals_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_schedule_proposals_school_id_instrument_id_fkey"
            columns: ["school_id", "instrument_id"]
            isOneToOne: false
            referencedRelation: "school_instruments"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_schedule_proposals_school_id_lesson_event_id_fkey"
            columns: ["school_id", "lesson_event_id"]
            isOneToOne: false
            referencedRelation: "lesson_events"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_schedule_proposals_school_id_place_id_fkey"
            columns: ["school_id", "place_id"]
            isOneToOne: false
            referencedRelation: "lesson_places"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_schedule_proposals_school_id_product_id_fkey"
            columns: ["school_id", "product_id"]
            isOneToOne: false
            referencedRelation: "service_products"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_schedule_proposals_school_id_service_entitlement_id_fkey"
            columns: ["school_id", "service_entitlement_id"]
            isOneToOne: false
            referencedRelation: "lesson_service_entitlements"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_schedule_proposals_school_id_student_id_fkey"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "person_id"]
          },
          {
            foreignKeyName: "lesson_schedule_proposals_school_id_teacher_id_fkey"
            columns: ["school_id", "teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["school_id", "person_id"]
          },
          {
            foreignKeyName: "lesson_schedule_proposals_superseded_by_proposal_id_fkey"
            columns: ["superseded_by_proposal_id"]
            isOneToOne: false
            referencedRelation: "lesson_schedule_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_series: {
        Row: {
          created_at: string
          created_by: string
          default_place_id: string
          ends_on: string | null
          id: string
          instrument_id: string | null
          product_id: string
          recurrence_rule: Json
          school_id: string
          starts_on: string
          status: string
          student_id: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          default_place_id: string
          ends_on?: string | null
          id?: string
          instrument_id?: string | null
          product_id: string
          recurrence_rule: Json
          school_id: string
          starts_on: string
          status?: string
          student_id: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          default_place_id?: string
          ends_on?: string | null
          id?: string
          instrument_id?: string | null
          product_id?: string
          recurrence_rule?: Json
          school_id?: string
          starts_on?: string
          status?: string
          student_id?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_series_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_series_school_id_default_place_id_fkey"
            columns: ["school_id", "default_place_id"]
            isOneToOne: false
            referencedRelation: "lesson_places"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_series_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_series_school_id_instrument_id_fkey"
            columns: ["school_id", "instrument_id"]
            isOneToOne: false
            referencedRelation: "school_instruments"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_series_school_id_product_id_fkey"
            columns: ["school_id", "product_id"]
            isOneToOne: false
            referencedRelation: "service_products"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_series_school_id_student_id_fkey"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "person_id"]
          },
          {
            foreignKeyName: "lesson_series_school_id_teacher_id_fkey"
            columns: ["school_id", "teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["school_id", "person_id"]
          },
        ]
      }
      lesson_series_billing_terms: {
        Row: {
          amount_cents: number
          billing_mode: string
          billing_timing: string
          created_at: string
          created_by: string
          currency: string
          effective_from: string
          effective_until: string | null
          id: string
          lesson_series_id: string
          offering_name: string
          school_id: string
          source_product_id: string
        }
        Insert: {
          amount_cents: number
          billing_mode: string
          billing_timing?: string
          created_at?: string
          created_by: string
          currency: string
          effective_from: string
          effective_until?: string | null
          id?: string
          lesson_series_id: string
          offering_name: string
          school_id: string
          source_product_id: string
        }
        Update: {
          amount_cents?: number
          billing_mode?: string
          billing_timing?: string
          created_at?: string
          created_by?: string
          currency?: string
          effective_from?: string
          effective_until?: string | null
          id?: string
          lesson_series_id?: string
          offering_name?: string
          school_id?: string
          source_product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_series_billing_terms_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_series_billing_terms_school_id_lesson_series_id_fkey"
            columns: ["school_id", "lesson_series_id"]
            isOneToOne: false
            referencedRelation: "lesson_series"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_series_billing_terms_school_id_source_product_id_fkey"
            columns: ["school_id", "source_product_id"]
            isOneToOne: false
            referencedRelation: "service_products"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      lesson_service_entitlements: {
        Row: {
          assigned_teacher_id: string | null
          billing_account_id: string
          created_at: string
          created_by: string | null
          creation_source: string
          duration_minutes: number
          expires_at: string | null
          id: string
          initiated_by_auth_user_id: string | null
          scheduled_at: string | null
          scheduled_lesson_event_id: string | null
          school_id: string
          source_lesson_event_id: string
          source_request_id: string
          status: string
          student_id: string
          updated_at: string
        }
        Insert: {
          assigned_teacher_id?: string | null
          billing_account_id: string
          created_at?: string
          created_by?: string | null
          creation_source?: string
          duration_minutes: number
          expires_at?: string | null
          id?: string
          initiated_by_auth_user_id?: string | null
          scheduled_at?: string | null
          scheduled_lesson_event_id?: string | null
          school_id: string
          source_lesson_event_id: string
          source_request_id: string
          status?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          assigned_teacher_id?: string | null
          billing_account_id?: string
          created_at?: string
          created_by?: string | null
          creation_source?: string
          duration_minutes?: number
          expires_at?: string | null
          id?: string
          initiated_by_auth_user_id?: string | null
          scheduled_at?: string | null
          scheduled_lesson_event_id?: string | null
          school_id?: string
          source_lesson_event_id?: string
          source_request_id?: string
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_service_entitlements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_service_entitlements_school_id_assigned_teacher_id_fkey"
            columns: ["school_id", "assigned_teacher_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_service_entitlements_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_service_entitlements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_service_entitlements_school_id_scheduled_lesson_eve_fkey"
            columns: ["school_id", "scheduled_lesson_event_id"]
            isOneToOne: false
            referencedRelation: "lesson_events"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_service_entitlements_school_id_source_lesson_event__fkey"
            columns: ["school_id", "source_lesson_event_id"]
            isOneToOne: false
            referencedRelation: "lesson_events"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_service_entitlements_school_id_source_request_id_fkey"
            columns: ["school_id", "source_request_id"]
            isOneToOne: false
            referencedRelation: "lesson_change_current_decisions"
            referencedColumns: ["school_id", "request_id"]
          },
          {
            foreignKeyName: "lesson_service_entitlements_school_id_source_request_id_fkey"
            columns: ["school_id", "source_request_id"]
            isOneToOne: false
            referencedRelation: "lesson_change_requests"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "lesson_service_entitlements_school_id_student_id_fkey"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      owner_notification_email_outbox: {
        Row: {
          accepted_at: string | null
          approval_request_id: string
          created_at: string
          delivered_at: string | null
          failed_at: string | null
          id: string
          idempotency_key: string
          message_text: string
          notification_id: string
          provider_email_id: string | null
          provider_error_code: string | null
          provider_error_message: string | null
          recipient_email: string
          retry_count: number
          retry_not_before: string | null
          school_id: string
          status: string
          subject: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          approval_request_id: string
          created_at?: string
          delivered_at?: string | null
          failed_at?: string | null
          id?: string
          idempotency_key: string
          message_text: string
          notification_id: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          provider_error_message?: string | null
          recipient_email: string
          retry_count?: number
          retry_not_before?: string | null
          school_id: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          approval_request_id?: string
          created_at?: string
          delivered_at?: string | null
          failed_at?: string | null
          id?: string
          idempotency_key?: string
          message_text?: string
          notification_id?: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          provider_error_message?: string | null
          recipient_email?: string
          retry_count?: number
          retry_not_before?: string | null
          school_id?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_notification_email_outb_school_id_approval_request_i_fkey"
            columns: ["school_id", "approval_request_id"]
            isOneToOne: false
            referencedRelation: "billing_approval_requests"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "owner_notification_email_outbox_school_id_notification_id_fkey"
            columns: ["school_id", "notification_id"]
            isOneToOne: false
            referencedRelation: "owner_notifications"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      owner_notifications: {
        Row: {
          archived_at: string | null
          created_at: string
          dedupe_key: string
          entity_id: string
          entity_type: string
          href: string
          id: string
          kind: string
          message: string
          metadata: Json
          read_at: string | null
          recipient_profile_id: string
          resolved_at: string | null
          school_id: string
          title: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          dedupe_key: string
          entity_id: string
          entity_type: string
          href: string
          id?: string
          kind: string
          message: string
          metadata?: Json
          read_at?: string | null
          recipient_profile_id: string
          resolved_at?: string | null
          school_id: string
          title: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          dedupe_key?: string
          entity_id?: string
          entity_type?: string
          href?: string
          id?: string
          kind?: string
          message?: string
          metadata?: Json
          read_at?: string | null
          recipient_profile_id?: string
          resolved_at?: string | null
          school_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_notifications_recipient_profile_id_fkey"
            columns: ["recipient_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owner_notifications_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payer_calendar_subscriptions: {
        Row: {
          billing_account_id: string
          created_at: string
          id: string
          last_accessed_at: string | null
          revoked_at: string | null
          school_id: string
          token_hash: string
        }
        Insert: {
          billing_account_id: string
          created_at?: string
          id?: string
          last_accessed_at?: string | null
          revoked_at?: string | null
          school_id: string
          token_hash: string
        }
        Update: {
          billing_account_id?: string
          created_at?: string
          id?: string
          last_accessed_at?: string | null
          revoked_at?: string | null
          school_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "payer_calendar_subscriptions_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      payer_portal_authorizations: {
        Row: {
          billing_account_id: string
          created_at: string
          normalized_email: string
          school_id: string
          updated_at: string
        }
        Insert: {
          billing_account_id: string
          created_at?: string
          normalized_email: string
          school_id: string
          updated_at?: string
        }
        Update: {
          billing_account_id?: string
          created_at?: string
          normalized_email?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payer_portal_authorizations_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      payment_attempts: {
        Row: {
          amount_cents: number
          approval_request_id: string | null
          collection_mandate_id: string | null
          billing_account_id: string
          billing_period_id: string
          created_at: string
          created_by: string | null
          currency: string
          failed_at: string | null
          failure_code: string | null
          failure_message: string | null
          id: string
          idempotency_key: string
          payment_connection_id: string
          payment_method_id: string | null
          provider_charge_id: string | null
          provider_customer_id: string
          provider_payment_intent_id: string | null
          receipt_url: string | null
          school_id: string
          status: string
          submitted_at: string | null
          succeeded_at: string | null
          updated_at: string
        }
        Insert: {
          amount_cents: number
          approval_request_id?: string | null
          collection_mandate_id?: string | null
          billing_account_id: string
          billing_period_id: string
          created_at?: string
          created_by?: string | null
          currency: string
          failed_at?: string | null
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          idempotency_key: string
          payment_connection_id: string
          payment_method_id?: string | null
          provider_charge_id?: string | null
          provider_customer_id: string
          provider_payment_intent_id?: string | null
          receipt_url?: string | null
          school_id: string
          status?: string
          submitted_at?: string | null
          succeeded_at?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          approval_request_id?: string | null
          collection_mandate_id?: string | null
          billing_account_id?: string
          billing_period_id?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          failed_at?: string | null
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          idempotency_key?: string
          payment_connection_id?: string
          payment_method_id?: string | null
          provider_charge_id?: string | null
          provider_customer_id?: string
          provider_payment_intent_id?: string | null
          receipt_url?: string | null
          school_id?: string
          status?: string
          submitted_at?: string | null
          succeeded_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_attempts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_attempts_school_id_approval_request_id_fkey"
            columns: ["school_id", "approval_request_id"]
            isOneToOne: false
            referencedRelation: "billing_approval_requests"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "payment_attempts_collection_mandate_fkey"
            columns: ["school_id", "collection_mandate_id"]
            isOneToOne: false
            referencedRelation: "billing_collection_mandates"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "payment_attempts_school_id_billing_account_id_billing_peri_fkey"
            columns: ["school_id", "billing_account_id", "billing_period_id"]
            isOneToOne: false
            referencedRelation: "billing_periods"
            referencedColumns: ["school_id", "billing_account_id", "id"]
          },
          {
            foreignKeyName: "payment_attempts_school_id_payment_connection_id_fkey"
            columns: ["school_id", "payment_connection_id"]
            isOneToOne: false
            referencedRelation: "school_payment_connections"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "payment_attempts_school_id_payment_method_id_billing_accou_fkey"
            columns: ["school_id", "payment_method_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_payment_methods"
            referencedColumns: ["school_id", "id", "billing_account_id"]
          },
          {
            foreignKeyName: "payment_attempts_school_id_provider_customer_id_billing_ac_fkey"
            columns: ["school_id", "provider_customer_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_provider_customers"
            referencedColumns: ["school_id", "id", "billing_account_id"]
          },
          {
            foreignKeyName: "payment_attempts_school_id_provider_customer_id_payment_co_fkey"
            columns: [
              "school_id",
              "provider_customer_id",
              "payment_connection_id",
            ]
            isOneToOne: false
            referencedRelation: "billing_provider_customers"
            referencedColumns: ["school_id", "id", "payment_connection_id"]
          },
        ]
      }
      payment_disputes: {
        Row: {
          amount_cents: number
          closed_at: string | null
          created_at: string
          currency: string
          evidence_due_at: string | null
          id: string
          payment_attempt_id: string
          provider_dispute_id: string
          reason: string | null
          school_id: string
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          closed_at?: string | null
          created_at?: string
          currency: string
          evidence_due_at?: string | null
          id?: string
          payment_attempt_id: string
          provider_dispute_id: string
          reason?: string | null
          school_id: string
          status: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          closed_at?: string | null
          created_at?: string
          currency?: string
          evidence_due_at?: string | null
          id?: string
          payment_attempt_id?: string
          provider_dispute_id?: string
          reason?: string | null
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_disputes_school_id_payment_attempt_id_fkey"
            columns: ["school_id", "payment_attempt_id"]
            isOneToOne: false
            referencedRelation: "payment_attempts"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      payment_method_consents: {
        Row: {
          accepted_at: string
          billing_account_id: string
          channel: string
          created_at: string
          evidence: Json
          id: string
          payment_method_id: string
          provider_setup_intent_id: string | null
          revoked_at: string | null
          school_id: string
          terms_sha256: string
          terms_version: string
          usage_scope: string
        }
        Insert: {
          accepted_at: string
          billing_account_id: string
          channel: string
          created_at?: string
          evidence?: Json
          id?: string
          payment_method_id: string
          provider_setup_intent_id?: string | null
          revoked_at?: string | null
          school_id: string
          terms_sha256: string
          terms_version: string
          usage_scope: string
        }
        Update: {
          accepted_at?: string
          billing_account_id?: string
          channel?: string
          created_at?: string
          evidence?: Json
          id?: string
          payment_method_id?: string
          provider_setup_intent_id?: string | null
          revoked_at?: string | null
          school_id?: string
          terms_sha256?: string
          terms_version?: string
          usage_scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_method_consents_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "payment_method_consents_school_id_payment_method_id_billin_fkey"
            columns: ["school_id", "payment_method_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_payment_methods"
            referencedColumns: ["school_id", "id", "billing_account_id"]
          },
        ]
      }
      payment_method_setup_requests: {
        Row: {
          billing_account_id: string
          completed_at: string | null
          created_at: string
          expires_at: string
          id: string
          initiated_by: string
          provider_checkout_session_id: string | null
          provider_customer_id: string
          school_id: string
          status: string
          terms_sha256: string
          terms_text: string
          terms_version: string
          updated_at: string
        }
        Insert: {
          billing_account_id: string
          completed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          initiated_by: string
          provider_checkout_session_id?: string | null
          provider_customer_id: string
          school_id: string
          status?: string
          terms_sha256: string
          terms_text: string
          terms_version: string
          updated_at?: string
        }
        Update: {
          billing_account_id?: string
          completed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          initiated_by?: string
          provider_checkout_session_id?: string | null
          provider_customer_id?: string
          school_id?: string
          status?: string
          terms_sha256?: string
          terms_text?: string
          terms_version?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_method_setup_requests_initiated_by_fkey"
            columns: ["initiated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_method_setup_requests_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "payment_method_setup_requests_school_id_provider_customer__fkey"
            columns: ["school_id", "provider_customer_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_provider_customers"
            referencedColumns: ["school_id", "id", "billing_account_id"]
          },
        ]
      }
      payment_policy_rules: {
        Row: {
          approval_requirement: string
          collection_method: string
          due_day_of_month: number | null
          failed_payment_retry_count: number
          grace_period_days: number
          late_fee_cents: number
          policy_version_id: string
        }
        Insert: {
          approval_requirement?: string
          collection_method?: string
          due_day_of_month?: number | null
          failed_payment_retry_count?: number
          grace_period_days?: number
          late_fee_cents?: number
          policy_version_id: string
        }
        Update: {
          approval_requirement?: string
          collection_method?: string
          due_day_of_month?: number | null
          failed_payment_retry_count?: number
          grace_period_days?: number
          late_fee_cents?: number
          policy_version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_policy_rules_policy_version_id_fkey"
            columns: ["policy_version_id"]
            isOneToOne: true
            referencedRelation: "school_policy_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_provider_events: {
        Row: {
          api_version: string | null
          event_type: string
          id: string
          last_error: string | null
          livemode: boolean
          payload: Json
          processed_at: string | null
          processing_attempts: number
          processing_started_at: string | null
          processing_status: string
          provider: string
          provider_account_id: string | null
          provider_created_at: string | null
          provider_event_id: string
          provider_object_id: string | null
          received_at: string
        }
        Insert: {
          api_version?: string | null
          event_type: string
          id?: string
          last_error?: string | null
          livemode: boolean
          payload: Json
          processed_at?: string | null
          processing_attempts?: number
          processing_started_at?: string | null
          processing_status?: string
          provider: string
          provider_account_id?: string | null
          provider_created_at?: string | null
          provider_event_id: string
          provider_object_id?: string | null
          received_at?: string
        }
        Update: {
          api_version?: string | null
          event_type?: string
          id?: string
          last_error?: string | null
          livemode?: boolean
          payload?: Json
          processed_at?: string | null
          processing_attempts?: number
          processing_started_at?: string | null
          processing_status?: string
          provider?: string
          provider_account_id?: string | null
          provider_created_at?: string | null
          provider_event_id?: string
          provider_object_id?: string | null
          received_at?: string
        }
        Relationships: []
      }
      payment_refunds: {
        Row: {
          amount_cents: number
          created_at: string
          created_by: string | null
          currency: string
          failure_code: string | null
          failure_message: string | null
          id: string
          idempotency_key: string
          payment_attempt_id: string
          provider_refund_id: string | null
          reason: string | null
          school_id: string
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          created_at?: string
          created_by?: string | null
          currency: string
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          idempotency_key: string
          payment_attempt_id: string
          provider_refund_id?: string | null
          reason?: string | null
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          idempotency_key?: string
          payment_attempt_id?: string
          provider_refund_id?: string | null
          reason?: string | null
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_refunds_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_refunds_school_id_payment_attempt_id_fkey"
            columns: ["school_id", "payment_attempt_id"]
            isOneToOne: false
            referencedRelation: "payment_attempts"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      payment_state_history: {
        Row: {
          actor_profile_id: string | null
          created_at: string
          entity_id: string
          entity_type: string
          from_status: string | null
          id: number
          metadata: Json
          provider_event_id: string | null
          school_id: string
          source: string
          to_status: string
        }
        Insert: {
          actor_profile_id?: string | null
          created_at?: string
          entity_id: string
          entity_type: string
          from_status?: string | null
          id?: never
          metadata?: Json
          provider_event_id?: string | null
          school_id: string
          source: string
          to_status: string
        }
        Update: {
          actor_profile_id?: string | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          from_status?: string | null
          id?: never
          metadata?: Json
          provider_event_id?: string | null
          school_id?: string
          source?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_state_history_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_state_history_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      people: {
        Row: {
          avatar_path: string | null
          created_at: string
          email: string | null
          external_ref: string | null
          first_name: string
          id: string
          last_name: string
          phone: string | null
          preferred_name: string | null
          profile_id: string | null
          school_id: string
          status: string
          updated_at: string
        }
        Insert: {
          avatar_path?: string | null
          created_at?: string
          email?: string | null
          external_ref?: string | null
          first_name: string
          id?: string
          last_name: string
          phone?: string | null
          preferred_name?: string | null
          profile_id?: string | null
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          email?: string | null
          external_ref?: string | null
          first_name?: string
          id?: string
          last_name?: string
          phone?: string | null
          preferred_name?: string | null
          profile_id?: string | null
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "people_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "people_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          granted_at: string
          granted_by: string | null
          notes: string | null
          profile_id: string
          status: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          notes?: string | null
          profile_id: string
          status?: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          notes?: string | null
          profile_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_admins_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_admins_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_support_incidents: {
        Row: {
          acknowledged_at: string | null
          created_at: string
          diagnostics: Json
          failure_category: string
          id: string
          kind: string
          reported_by: string
          resolved_at: string | null
          school_id: string
          source_id: string
          source_type: string
          status: string
          summary: string
        }
        Insert: {
          acknowledged_at?: string | null
          created_at?: string
          diagnostics?: Json
          failure_category: string
          id?: string
          kind: string
          reported_by: string
          resolved_at?: string | null
          school_id: string
          source_id: string
          source_type: string
          status?: string
          summary: string
        }
        Update: {
          acknowledged_at?: string | null
          created_at?: string
          diagnostics?: Json
          failure_category?: string
          id?: string
          kind?: string
          reported_by?: string
          resolved_at?: string | null
          school_id?: string
          source_id?: string
          source_type?: string
          status?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_support_incidents_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_support_incidents_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          avatar_path?: string | null
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      school_documents: {
        Row: {
          created_at: string
          id: string
          mime_type: string
          name: string
          school_id: string
          size_bytes: number
          status: string
          storage_path: string
          updated_at: string
          uploaded_by: string
        }
        Insert: {
          created_at?: string
          id?: string
          mime_type: string
          name: string
          school_id: string
          size_bytes: number
          status?: string
          storage_path: string
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          id?: string
          mime_type?: string
          name?: string
          school_id?: string
          size_bytes?: number
          status?: string
          storage_path?: string
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_documents_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_family_cancellation_settings: {
        Row: {
          created_at: string
          refund_portal_mode: string
          school_id: string
          timely_approval_mode: string
          updated_at: string
          updated_by: string
        }
        Insert: {
          created_at?: string
          refund_portal_mode?: string
          school_id: string
          timely_approval_mode?: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          created_at?: string
          refund_portal_mode?: string
          school_id?: string
          timely_approval_mode?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_family_cancellation_settings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_family_cancellation_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_instruments: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          normalized_name: string | null
          school_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          normalized_name?: string | null
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          normalized_name?: string | null
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_instruments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_onboarding_invitations: {
        Row: {
          accepted_at: string | null
          claimed_at: string | null
          claimed_by: string | null
          claimed_school_id: string | null
          created_at: string
          delivery_status: string
          expires_at: string
          failed_at: string | null
          id: string
          intended_school_name: string | null
          issued_by: string | null
          normalized_email: string
          provider_email_id: string | null
          provider_error_code: string | null
          status: string
          token_hash: string | null
          updated_at: string
        }
        Insert: {
          claimed_at?: string | null
          claimed_by?: string | null
          claimed_school_id?: string | null
          created_at?: string
          delivery_status?: string
          expires_at: string
          accepted_at?: string | null
          failed_at?: string | null
          id?: string
          intended_school_name?: string | null
          issued_by?: string | null
          normalized_email: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          status?: string
          token_hash?: string | null
          updated_at?: string
        }
        Update: {
          claimed_at?: string | null
          claimed_by?: string | null
          claimed_school_id?: string | null
          created_at?: string
          delivery_status?: string
          expires_at?: string
          accepted_at?: string | null
          failed_at?: string | null
          id?: string
          intended_school_name?: string | null
          issued_by?: string | null
          normalized_email?: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          status?: string
          token_hash?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      school_members: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          joined_at: string | null
          profile_id: string
          role: string
          school_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          joined_at?: string | null
          profile_id: string
          role: string
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          joined_at?: string | null
          profile_id?: string
          role?: string
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_members_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_members_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_payment_connections: {
        Row: {
          charges_enabled: boolean
          created_at: string
          currently_due: Json
          details_submitted: boolean
          disabled_reason: string | null
          eventually_due: Json
          id: string
          last_synced_at: string | null
          livemode: boolean
          past_due: Json
          payouts_enabled: boolean
          pending_verification: Json
          provider: string
          provider_account_id: string | null
          requirement_errors: Json
          requirements_deadline: string | null
          school_id: string
          status: string
          updated_at: string
        }
        Insert: {
          charges_enabled?: boolean
          created_at?: string
          currently_due?: Json
          details_submitted?: boolean
          disabled_reason?: string | null
          eventually_due?: Json
          id?: string
          last_synced_at?: string | null
          livemode?: boolean
          past_due?: Json
          payouts_enabled?: boolean
          pending_verification?: Json
          provider?: string
          provider_account_id?: string | null
          requirement_errors?: Json
          requirements_deadline?: string | null
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          charges_enabled?: boolean
          created_at?: string
          currently_due?: Json
          details_submitted?: boolean
          disabled_reason?: string | null
          eventually_due?: Json
          id?: string
          last_synced_at?: string | null
          livemode?: boolean
          past_due?: Json
          payouts_enabled?: boolean
          pending_verification?: Json
          provider?: string
          provider_account_id?: string | null
          requirement_errors?: Json
          requirements_deadline?: string | null
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_payment_connections_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_policies: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_default: boolean
          kind: string
          name: string
          school_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_default?: boolean
          kind: string
          name: string
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_default?: boolean
          kind?: string
          name?: string
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_policies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_policies_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_policy_versions: {
        Row: {
          created_at: string
          created_by: string
          editor_content: Json
          effective_from: string | null
          id: string
          plain_text: string
          policy_id: string
          published_at: string | null
          school_id: string
          version_number: number
        }
        Insert: {
          created_at?: string
          created_by: string
          editor_content?: Json
          effective_from?: string | null
          id?: string
          plain_text?: string
          policy_id: string
          published_at?: string | null
          school_id: string
          version_number: number
        }
        Update: {
          created_at?: string
          created_by?: string
          editor_content?: Json
          effective_from?: string | null
          id?: string
          plain_text?: string
          policy_id?: string
          published_at?: string | null
          school_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "school_policy_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_policy_versions_school_id_policy_id_fkey"
            columns: ["school_id", "policy_id"]
            isOneToOne: false
            referencedRelation: "school_policies"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      schools: {
        Row: {
          address_line_1: string | null
          address_line_2: string | null
          billing_day: number
          billing_timing_default: string
          city: string | null
          created_at: string
          created_by: string
          currency: string
          family_billing_mode: string
          font_key: string
          id: string
          intended_charge_day: number
          logo_path: string | null
          name: string
          onboarding_completed_at: string | null
          payer_review_days: number
          phone: string | null
          postal_code: string | null
          primary_color: string | null
          reply_to_email: string | null
          region: string | null
          slug: string
          theme_key: string
          timezone: string
          updated_at: string
        }
        Insert: {
          address_line_1?: string | null
          address_line_2?: string | null
          billing_day?: number
          billing_timing_default?: string
          city?: string | null
          created_at?: string
          created_by: string
          currency?: string
          family_billing_mode?: string
          font_key?: string
          id?: string
          intended_charge_day?: number
          logo_path?: string | null
          name: string
          onboarding_completed_at?: string | null
          payer_review_days?: number
          phone?: string | null
          postal_code?: string | null
          primary_color?: string | null
          reply_to_email?: string | null
          region?: string | null
          slug: string
          theme_key?: string
          timezone: string
          updated_at?: string
        }
        Update: {
          address_line_1?: string | null
          address_line_2?: string | null
          billing_day?: number
          billing_timing_default?: string
          city?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          family_billing_mode?: string
          font_key?: string
          id?: string
          intended_charge_day?: number
          logo_path?: string | null
          name?: string
          onboarding_completed_at?: string | null
          payer_review_days?: number
          phone?: string | null
          postal_code?: string | null
          primary_color?: string | null
          reply_to_email?: string | null
          region?: string | null
          slug?: string
          theme_key?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schools_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      security_rate_limit_buckets: {
        Row: {
          blocked_until: string | null
          request_count: number
          scope: string
          subject_hash: string
          updated_at: string
          window_started_at: string
        }
        Insert: {
          blocked_until?: string | null
          request_count?: number
          scope: string
          subject_hash: string
          updated_at?: string
          window_started_at: string
        }
        Update: {
          blocked_until?: string | null
          request_count?: number
          scope?: string
          subject_hash?: string
          updated_at?: string
          window_started_at?: string
        }
        Relationships: []
      }
      service_product_policy_selections: {
        Row: {
          created_at: string
          policy_id: string | null
          policy_kind: string
          product_id: string
          school_id: string
          updated_at: string
          use_school_default: boolean
        }
        Insert: {
          created_at?: string
          policy_id?: string | null
          policy_kind: string
          product_id: string
          school_id: string
          updated_at?: string
          use_school_default?: boolean
        }
        Update: {
          created_at?: string
          policy_id?: string | null
          policy_kind?: string
          product_id?: string
          school_id?: string
          updated_at?: string
          use_school_default?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "service_product_policy_select_school_id_policy_id_policy_k_fkey"
            columns: ["school_id", "policy_id", "policy_kind"]
            isOneToOne: false
            referencedRelation: "school_policies"
            referencedColumns: ["school_id", "id", "kind"]
          },
          {
            foreignKeyName: "service_product_policy_selections_school_id_product_id_fkey"
            columns: ["school_id", "product_id"]
            isOneToOne: false
            referencedRelation: "service_products"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      service_location_access_log: {
        Row: {
          accessed_at: string
          actor_profile_id: string
          id: string
          lesson_event_id: string | null
          purpose: string
          school_id: string
          service_location_id: string
        }
        Insert: {
          accessed_at?: string
          actor_profile_id: string
          id?: string
          lesson_event_id?: string | null
          purpose?: string
          school_id: string
          service_location_id: string
        }
        Update: {
          accessed_at?: string
          actor_profile_id?: string
          id?: string
          lesson_event_id?: string | null
          purpose?: string
          school_id?: string
          service_location_id?: string
        }
        Relationships: []
      }
      service_products: {
        Row: {
          billing_timing_override: string | null
          capacity: number
          created_at: string
          created_by: string
          currency: string
          description: string | null
          duration_minutes: number
          format: string
          id: string
          name: string
          price_cents: number
          pricing_model: string
          school_id: string
          status: string
          stripe_account_id: string | null
          stripe_price_id: string | null
          stripe_product_id: string | null
          stripe_sync_status: string
          updated_at: string
        }
        Insert: {
          billing_timing_override?: string | null
          capacity?: number
          created_at?: string
          created_by: string
          currency?: string
          description?: string | null
          duration_minutes: number
          format: string
          id?: string
          name: string
          price_cents: number
          pricing_model?: string
          school_id: string
          status?: string
          stripe_account_id?: string | null
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          stripe_sync_status?: string
          updated_at?: string
        }
        Update: {
          billing_timing_override?: string | null
          capacity?: number
          created_at?: string
          created_by?: string
          currency?: string
          description?: string | null
          duration_minutes?: number
          format?: string
          id?: string
          name?: string
          price_cents?: number
          pricing_model?: string
          school_id?: string
          status?: string
          stripe_account_id?: string | null
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          stripe_sync_status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_products_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_products_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_deliveries: {
        Row: {
          accepted_at: string | null
          approval_request_id: string
          attempt_number: number
          billing_account_id: string
          body_sha256: string
          created_at: string
          created_by: string | null
          delivered_at: string | null
          failed_at: string | null
          id: string
          message_kind: string
          messaging_service_sid: string | null
          provider: string
          provider_error_code: string | null
          provider_error_message: string | null
          provider_message_sid: string | null
          recipient_phone_e164: string
          school_id: string
          sent_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          approval_request_id: string
          attempt_number?: number
          billing_account_id: string
          body_sha256: string
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          failed_at?: string | null
          id?: string
          message_kind: string
          messaging_service_sid?: string | null
          provider?: string
          provider_error_code?: string | null
          provider_error_message?: string | null
          provider_message_sid?: string | null
          recipient_phone_e164: string
          school_id: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          approval_request_id?: string
          attempt_number?: number
          billing_account_id?: string
          body_sha256?: string
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          failed_at?: string | null
          id?: string
          message_kind?: string
          messaging_service_sid?: string | null
          provider?: string
          provider_error_code?: string | null
          provider_error_message?: string | null
          provider_message_sid?: string | null
          recipient_phone_e164?: string
          school_id?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_deliveries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_deliveries_school_id_approval_request_id_fkey"
            columns: ["school_id", "approval_request_id"]
            isOneToOne: false
            referencedRelation: "billing_approval_requests"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "sms_deliveries_school_id_billing_account_id_fkey"
            columns: ["school_id", "billing_account_id"]
            isOneToOne: false
            referencedRelation: "billing_accounts"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      sms_delivery_status_events: {
        Row: {
          delivery_id: string | null
          event_fingerprint: string
          id: number
          provider: string
          provider_error_code: string | null
          provider_message_sid: string
          provider_status: string
          received_at: string
        }
        Insert: {
          delivery_id?: string | null
          event_fingerprint: string
          id?: never
          provider?: string
          provider_error_code?: string | null
          provider_message_sid: string
          provider_status: string
          received_at?: string
        }
        Update: {
          delivery_id?: string | null
          event_fingerprint?: string
          id?: never
          provider?: string
          provider_error_code?: string | null
          provider_message_sid?: string
          provider_status?: string
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_delivery_status_events_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "sms_deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_opt_in_events: {
        Row: {
          consent_text: string | null
          consent_version: string | null
          event_fingerprint: string | null
          event_sequence: number
          event_type: string
          full_name: string
          id: string
          messaging_service_sid: string | null
          metadata: Json
          occurred_at: string
          phone_e164: string
          provider_message_sid: string | null
          school_name: string
          source: string
        }
        Insert: {
          consent_text?: string | null
          consent_version?: string | null
          event_fingerprint?: string | null
          event_sequence?: never
          event_type: string
          full_name: string
          id?: string
          messaging_service_sid?: string | null
          metadata?: Json
          occurred_at?: string
          phone_e164: string
          provider_message_sid?: string | null
          school_name: string
          source: string
        }
        Update: {
          consent_text?: string | null
          consent_version?: string | null
          event_fingerprint?: string | null
          event_sequence?: never
          event_type?: string
          full_name?: string
          id?: string
          messaging_service_sid?: string | null
          metadata?: Json
          occurred_at?: string
          phone_e164?: string
          provider_message_sid?: string | null
          school_name?: string
          source?: string
        }
        Relationships: []
      }
      stripe_catalog_operations: {
        Row: {
          actor_profile_id: string
          completed_at: string | null
          created_at: string
          error_class: string | null
          error_message: string | null
          id: string
          operation: string
          provider_account_id: string
          provider_price_id: string | null
          provider_product_id: string | null
          request_snapshot: Json
          school_id: string
          service_product_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          actor_profile_id: string
          completed_at?: string | null
          created_at?: string
          error_class?: string | null
          error_message?: string | null
          id?: string
          operation: string
          provider_account_id: string
          provider_price_id?: string | null
          provider_product_id?: string | null
          request_snapshot: Json
          school_id: string
          service_product_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          actor_profile_id?: string
          completed_at?: string | null
          created_at?: string
          error_class?: string | null
          error_message?: string | null
          id?: string
          operation?: string
          provider_account_id?: string
          provider_price_id?: string | null
          provider_product_id?: string | null
          request_snapshot?: Json
          school_id?: string
          service_product_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stripe_catalog_operations_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stripe_catalog_operations_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stripe_catalog_operations_service_product_id_fkey"
            columns: ["service_product_id"]
            isOneToOne: false
            referencedRelation: "service_products"
            referencedColumns: ["id"]
          },
        ]
      }
      student_contacts: {
        Row: {
          contact_person_id: string
          created_at: string
          is_billing_contact: boolean
          is_primary: boolean
          relationship: string
          school_id: string
          student_id: string
        }
        Insert: {
          contact_person_id: string
          created_at?: string
          is_billing_contact?: boolean
          is_primary?: boolean
          relationship: string
          school_id: string
          student_id: string
        }
        Update: {
          contact_person_id?: string
          created_at?: string
          is_billing_contact?: boolean
          is_primary?: boolean
          relationship?: string
          school_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_contacts_school_id_contact_person_id_fkey"
            columns: ["school_id", "contact_person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "student_contacts_school_id_student_id_fkey"
            columns: ["school_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["school_id", "person_id"]
          },
        ]
      }
      students: {
        Row: {
          birth_date: string | null
          created_at: string
          enrollment_status: string
          notes: string | null
          person_id: string
          primary_teacher_id: string | null
          school_id: string
          updated_at: string
        }
        Insert: {
          birth_date?: string | null
          created_at?: string
          enrollment_status?: string
          notes?: string | null
          person_id: string
          primary_teacher_id?: string | null
          school_id: string
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          created_at?: string
          enrollment_status?: string
          notes?: string | null
          person_id?: string
          primary_teacher_id?: string | null
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_primary_teacher_school_fk"
            columns: ["school_id", "primary_teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["school_id", "person_id"]
          },
          {
            foreignKeyName: "students_school_id_person_id_fkey"
            columns: ["school_id", "person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      teacher_availability_rules: {
        Row: {
          created_at: string
          created_by: string
          effective_from: string
          effective_until: string | null
          end_time: string
          id: string
          school_id: string
          start_time: string
          teacher_id: string
          updated_at: string
          weekday: number
        }
        Insert: {
          created_at?: string
          created_by: string
          effective_from?: string
          effective_until?: string | null
          end_time: string
          id?: string
          school_id: string
          start_time: string
          teacher_id: string
          updated_at?: string
          weekday: number
        }
        Update: {
          created_at?: string
          created_by?: string
          effective_from?: string
          effective_until?: string | null
          end_time?: string
          id?: string
          school_id?: string
          start_time?: string
          teacher_id?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "teacher_availability_rules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_availability_rules_school_id_teacher_id_fkey"
            columns: ["school_id", "teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["school_id", "person_id"]
          },
        ]
      }
      teacher_instruments: {
        Row: {
          created_at: string
          instrument_id: string
          school_id: string
          teacher_id: string
        }
        Insert: {
          created_at?: string
          instrument_id: string
          school_id: string
          teacher_id: string
        }
        Update: {
          created_at?: string
          instrument_id?: string
          school_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_instruments_school_id_instrument_id_fkey"
            columns: ["school_id", "instrument_id"]
            isOneToOne: false
            referencedRelation: "school_instruments"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "teacher_instruments_school_id_teacher_id_fkey"
            columns: ["school_id", "teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["school_id", "person_id"]
          },
        ]
      }
      teacher_invitation_deliveries: {
        Row: {
          accepted_at: string | null
          created_at: string
          created_by: string
          delivered_at: string | null
          failed_at: string | null
          id: string
          idempotency_key: string
          provider_email_id: string | null
          provider_error_code: string | null
          provider_error_message: string | null
          recipient_email: string
          recipient_profile_id: string
          school_id: string
          status: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          created_by: string
          delivered_at?: string | null
          failed_at?: string | null
          id?: string
          idempotency_key: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          provider_error_message?: string | null
          recipient_email: string
          recipient_profile_id: string
          school_id: string
          status?: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          created_by?: string
          delivered_at?: string | null
          failed_at?: string | null
          id?: string
          idempotency_key?: string
          provider_email_id?: string | null
          provider_error_code?: string | null
          provider_error_message?: string | null
          recipient_email?: string
          recipient_profile_id?: string
          school_id?: string
          status?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_invitation_deliveries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_invitation_deliveries_recipient_profile_id_fkey"
            columns: ["recipient_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_invitation_deliveries_school_id_teacher_id_fkey"
            columns: ["school_id", "teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["school_id", "person_id"]
          },
        ]
      }
      teachers: {
        Row: {
          bio: string | null
          can_manage_own_availability: boolean
          can_self_reschedule: boolean
          created_at: string
          default_lesson_minutes: number
          outside_availability_policy: string
          person_id: string
          scheduling_authority: string
          school_id: string
          updated_at: string
        }
        Insert: {
          bio?: string | null
          can_manage_own_availability?: boolean
          can_self_reschedule?: boolean
          created_at?: string
          default_lesson_minutes?: number
          outside_availability_policy?: string
          person_id: string
          scheduling_authority?: string
          school_id: string
          updated_at?: string
        }
        Update: {
          bio?: string | null
          can_manage_own_availability?: boolean
          can_self_reschedule?: boolean
          created_at?: string
          default_lesson_minutes?: number
          outside_availability_policy?: string
          person_id?: string
          scheduling_authority?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teachers_school_id_person_id_fkey"
            columns: ["school_id", "person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      user_view_preferences: {
        Row: {
          created_at: string
          profile_id: string
          school_id: string
          settings: Json
          updated_at: string
          view_key: string
        }
        Insert: {
          created_at?: string
          profile_id: string
          school_id: string
          settings?: Json
          updated_at?: string
          view_key: string
        }
        Update: {
          created_at?: string
          profile_id?: string
          school_id?: string
          settings?: Json
          updated_at?: string
          view_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_view_preferences_school_id_profile_id_fkey"
            columns: ["school_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "school_members"
            referencedColumns: ["school_id", "profile_id"]
          },
        ]
      }
    }
    Views: {
      lesson_change_current_decisions: {
        Row: {
          adjustment_actions: Json | null
          beneficiary_student_id: string | null
          calendar_action: string | null
          correlation_id: string | null
          current_decision_revision_id: string | null
          decided_at: string | null
          decided_by: string | null
          expires_at: string | null
          internal_reason: string | null
          is_policy_override: boolean | null
          original_charge_treatment: string | null
          payer_summary: string | null
          policy_outcome_id: string | null
          refund_action: string | null
          replacement_kind: string | null
          replacement_minutes: number | null
          replacement_teacher_id: string | null
          request_disposition: string | null
          request_id: string | null
          revision_number: number | null
          school_id: string | null
          service_outcome: string | null
          teacher_constraint: string | null
          transferable_within_account: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "lesson_change_decision_revisions_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_change_requests_current_revision_fk"
            columns: ["school_id", "current_decision_revision_id"]
            isOneToOne: false
            referencedRelation: "lesson_change_decision_revisions"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
    }
    Functions: {
      accept_automatic_payment_authorization: {
        Args: {
          p_advance_notice_days: number
          p_evidence?: Json
          p_monthly_cap_cents: number | null
          raw_token: string
        }
        Returns: string
      }
      activate_my_teacher_memberships: { Args: never; Returns: number }
      add_billing_adjustment: {
        Args: {
          p_amount_cents: number
          p_billing_period_id: string
          p_category: string
          p_description: string
          p_kind: string
          p_school_id: string
        }
        Returns: string
      }
      add_outstanding_lesson_to_billing_draft: {
        Args: {
          p_billing_period_id: string
          p_lesson_event_id: string
          p_school_id: string
        }
        Returns: string
      }
      apply_automatic_family_timely_reschedule: {
        Args: { p_lesson_event_id: string }
        Returns: Json
      }
      apply_email_delivery_status: {
        Args: {
          p_delivery_id: string
          p_event_type: string
          p_occurred_at: string
        }
        Returns: undefined
      }
      apply_invoice_payment_intent_event: {
        Args: {
          p_charge_id?: string | null
          p_failure_code?: string | null
          p_failure_message?: string | null
          p_payment_attempt_id: string
          p_payment_intent_id: string
          p_provider_account_id: string
          p_provider_event_id?: string | null
          p_status: string
        }
        Returns: undefined
      }
      apply_pending_account_adjustments_to_period: {
        Args: {
          p_actor_id: string
          p_billing_account_id: string
          p_billing_period_id: string
          p_school_id: string
        }
        Returns: number
      }
      apply_sms_delivery_status: {
        Args: {
          p_delivery_id: string
          p_provider_error_code?: string
          p_provider_status: string
        }
        Returns: undefined
      }
      list_due_billing_approval_reminders: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_cents: number
          approval_request_id: string
          currency: string
          payer_first_name: string
          payer_last_name: string
          payer_preferred_name: string
          period_label: string
          recipient_email: string
          reply_to_email: string
          school_id: string
          school_name: string
        }[]
      }
      list_automatic_statement_notice_candidates: {
        Args: { p_limit?: number }
        Returns: {
          amount_cents: number
          billing_account_id: string
          billing_period_id: string
          currency: string
          notice_days: number
          period_label: string
          reply_to_email: string | null
          school_id: string
          school_name: string
        }[]
      }
      prepare_automatic_billing_statement_notice: {
        Args: {
          p_body_sha256: string
          p_billing_period_id: string
          p_from_address: string
          p_school_id: string
          p_subject: string
        }
        Returns: {
          idempotency_key: string
          notice_delivery_id: string
          recipient_email: string
        }[]
      }
      claim_due_automatic_invoice_collections: {
        Args: { p_livemode: boolean; p_limit?: number }
        Returns: {
          amount_cents: number
          billing_account_id: string
          billing_period_id: string
          currency: string
          idempotency_key: string
          payment_attempt_id: string
          school_id: string
          stripe_account: string
          stripe_customer: string
          stripe_payment_method: string
        }[]
      }
      prepare_billing_approval_reminder: {
        Args: {
          p_approval_request_id: string
          p_body_sha256: string
          p_expires_at: string
          p_from_address: string
          p_recipient_email: string
          p_subject: string
          p_token_hash: string
        }
        Returns: {
          email_delivery_id: string
          idempotency_key: string
          recipient_email: string
        }[]
      }
      approve_billing_request: { Args: { raw_token: string }; Returns: string }
      approve_client_portal_billing_request: {
        Args: { p_billing_period_id: string; p_school_id: string }
        Returns: Json
      }
      begin_payment_method_revocation: {
        Args: { p_payment_method_id: string }
        Returns: {
          provider_account_id: string
          provider_payment_method_id: string
        }[]
      }
      complete_lesson_payment_request: {
        Args: {
          p_charge_id: string
          p_checkout_session_id: string
          p_payment_intent_id: string
          p_provider_event_id: string
          p_request_id: string
          p_succeeded_at: string
        }
        Returns: string
      }
      can_decide_teacher_proposal: {
        Args: {
          p_profile_id: string
          p_school_id: string
          p_teacher_id: string
        }
        Returns: boolean
      }
      claim_lesson_created_email: {
        Args: { p_entity_id: string; p_entity_type: string }
        Returns: {
          id: string
          idempotency_key: string
          message_text: string
          recipient_email: string
          reply_to_email: string | null
          school_name: string
          subject: string
        }[]
      }
      claim_owner_notification_email_retry: {
        Args: { p_delivery_id: string }
        Returns: string
      }
      claim_payment_provider_event: {
        Args: { p_provider_event_id: string; p_stale_after_seconds?: number }
        Returns: {
          id: string
          processing_attempts: number
        }[]
      }
      client_portal_email_access_state: {
        Args: { p_email: string }
        Returns: string
      }
      complete_email_provider_submission: {
        Args: { p_delivery_id: string; p_provider_email_id: string }
        Returns: undefined
      }
      complete_payment_method_revocation: {
        Args: { p_payment_method_id: string }
        Returns: undefined
      }
      complete_payment_method_setup: {
        Args: {
          p_accepted_at: string
          p_brand: string
          p_display_label: string
          p_evidence: Json
          p_exp_month: number
          p_exp_year: number
          p_last_four: string
          p_method_type: string
          p_provider_checkout_session_id: string
          p_provider_payment_method_id: string
          p_provider_setup_intent_id: string
          p_setup_request_id: string
        }
        Returns: string
      }
      set_default_billing_payment_method: {
        Args: { p_payment_method_id: string }
        Returns: undefined
      }
      complete_sms_provider_submission: {
        Args: {
          p_delivery_id: string
          p_provider_error_code?: string
          p_provider_error_message?: string
          p_provider_message_sid: string
          p_provider_status: string
        }
        Returns: undefined
      }
      compute_lesson_event_billing_disposition: {
        Args: {
          p_as_of?: string
          p_lesson_event_id: string
          p_school_id: string
        }
        Returns: Json
      }
      compute_policy_lesson_event_billing_disposition: {
        Args: {
          p_as_of?: string
          p_lesson_event_id: string
          p_school_id: string
        }
        Returns: Json
      }
      consume_security_rate_limit: {
        Args: {
          p_block_seconds?: number
          p_limit: number
          p_scope: string
          p_subject_hash: string
          p_window_seconds: number
        }
        Returns: {
          allowed: boolean
          remaining: number
          retry_after_seconds: number
        }[]
      }
      create_billing_approval_email_delivery: {
        Args: {
          p_billing_period_id: string
          p_body_sha256: string
          p_expires_at: string
          p_from_address: string
          p_recipient_email: string
          p_school_id: string
          p_subject: string
          p_token_hash: string
        }
        Returns: {
          approval_request_id: string
          email_delivery_id: string
          idempotency_key: string
        }[]
      }
      create_billing_approval_sms_delivery: {
        Args: {
          p_billing_period_id: string
          p_body_sha256: string
          p_expires_at: string
          p_messaging_service_sid: string
          p_recipient_phone_e164: string
          p_school_id: string
          p_token_hash: string
        }
        Returns: {
          approval_request_id: string
          sms_delivery_id: string
        }[]
      }
      create_empty_family_billing_draft: {
        Args: {
          p_billing_account_id: string
          p_month: string
          p_school_id: string
        }
        Returns: string
      }
      discard_editable_billing_period: {
        Args: {
          p_billing_account_id: string
          p_billing_period_id: string
          p_school_id: string
        }
        Returns: undefined
      }
      create_orthogonal_revision_for_legacy_decision: {
        Args: { p_decision_id: string }
        Returns: string
      }
      create_outside_availability_entitlement_proposal: {
        Args: {
          p_entitlement_id: string
          p_local_start: string
          p_notes: string
          p_place_id: string
          p_reason: string
          p_school_id: string
          p_teacher_id: string
        }
        Returns: string
      }
      create_outside_availability_entitlement_proposal_with_instrument: {
        Args: {
          p_entitlement_id: string
          p_instrument_id: string
          p_local_start: string
          p_notes: string
          p_place_id: string
          p_reason: string
          p_school_id: string
          p_teacher_id: string
        }
        Returns: string
      }
      create_outside_availability_lesson_proposal: {
        Args: {
          p_ends_on: string
          p_local_start: string
          p_notes: string
          p_place_id: string
          p_product_id: string
          p_reason: string
          p_schedule_type: string
          p_school_id: string
          p_student_id: string
          p_teacher_id: string
        }
        Returns: string
      }
      create_outside_availability_lesson_proposal_with_instrument: {
        Args: {
          p_ends_on: string
          p_instrument_id: string
          p_local_start: string
          p_notes: string
          p_place_id: string
          p_product_id: string
          p_reason: string
          p_schedule_type: string
          p_school_id: string
          p_student_id: string
          p_teacher_id: string
        }
        Returns: string
      }
      create_onboarding_student_and_payer: {
        Args: {
          p_payer_email: string
          p_payer_first_name: string
          p_payer_last_name: string
          p_payer_profile_id: string
          p_relationship?: string
          p_school_id: string
          p_student_first_name: string
          p_student_last_name: string
        }
        Returns: Json
      }
      create_payer_for_existing_student: {
        Args: {
          p_operation_id?: string
          p_payer_email: string
          p_payer_first_name: string
          p_payer_last_name: string
          p_payer_profile_id: string
          p_relationship?: string
          p_school_id: string
          p_student_id: string
        }
        Returns: Json
      }
      create_student_and_payer: {
        Args: {
          p_operation_id?: string
          p_payer_email: string
          p_payer_first_name: string
          p_payer_last_name: string
          p_payer_profile_id: string
          p_relationship?: string
          p_school_id: string
          p_student_first_name: string
          p_student_last_name: string
        }
        Returns: Json
      }
      update_family_record: {
        Args: {
          p_account_name: string
          p_billing_account_id: string
          p_first_name: string
          p_last_name: string
          p_school_id: string
        }
        Returns: undefined
      }
      update_student_contact_relationship: {
        Args: {
          p_contact_person_id: string
          p_relationship: string
          p_school_id: string
          p_student_id: string
        }
        Returns: undefined
      }
      update_student_record: {
        Args: {
          p_birth_date: string | null
          p_email: string | null
          p_enrollment_status: string
          p_first_name: string
          p_last_name: string
          p_notes: string | null
          p_phone: string | null
          p_preferred_name: string | null
          p_school_id: string
          p_student_id: string
        }
        Returns: undefined
      }
      create_school: {
        Args: { school_name: string; school_timezone?: string }
        Returns: string
      }
      complete_school_onboarding: {
        Args: { p_school_id: string }
        Returns: undefined
      }
      complete_invoice_checkout_request: {
        Args: {
          p_charge_id: string
          p_checkout_session_id: string
          p_payment_intent_id: string
          p_provider_account_id: string
          p_provider_event_id: string
          p_request_id: string
        }
        Returns: undefined
      }
      create_single_lesson: {
        Args: {
          p_allow_outside_availability?: boolean
          p_local_start: string
          p_notes?: string
          p_override_reason?: string
          p_place_id: string
          p_product_id: string
          p_school_id: string
          p_student_id: string
          p_teacher_id: string
        }
        Returns: string
      }
      create_single_lesson_with_instrument: {
        Args: {
          p_allow_outside_availability?: boolean
          p_instrument_id: string
          p_local_start: string
          p_notes?: string
          p_override_reason?: string
          p_place_id: string
          p_product_id: string
          p_school_id: string
          p_student_id: string
          p_teacher_id: string
        }
        Returns: string
      }
      create_teacher_record: {
        Args: {
          p_email: string
          p_first_name: string
          p_instrument_names?: string[]
          p_last_name: string
          p_school_id: string
        }
        Returns: string
      }
      create_weekly_lesson_series: {
        Args: {
          p_allow_outside_availability?: boolean
          p_ends_on: string
          p_local_start: string
          p_notes?: string
          p_override_reason?: string
          p_place_id: string
          p_product_id: string
          p_school_id: string
          p_student_id: string
          p_teacher_id: string
        }
        Returns: Json
      }
      expire_invoice_checkout_request: {
        Args: {
          p_checkout_session_id: string
          p_provider_account_id: string
          p_request_id: string
        }
        Returns: undefined
      }
      reset_unsubmitted_invoice_checkout_attempt: {
        Args: {
          p_checkout_session_id: string
          p_provider_account_id: string
          p_request_id: string
        }
        Returns: undefined
      }
      create_weekly_lesson_series_with_instrument: {
        Args: {
          p_allow_outside_availability?: boolean
          p_ends_on: string
          p_instrument_id: string
          p_local_start: string
          p_notes?: string
          p_override_reason?: string
          p_place_id: string
          p_product_id: string
          p_school_id: string
          p_student_id: string
          p_teacher_id: string
        }
        Returns: Json
      }
      current_client_portal_access_state: { Args: never; Returns: string }
      current_teacher_is_assigned_to_student: {
        Args: { p_school_id: string; p_student_id: string }
        Returns: boolean
      }
      deactivate_teacher_access: {
        Args: { p_school_id: string; p_teacher_id: string }
        Returns: undefined
      }
      decide_outside_availability_lesson_proposal: {
        Args: {
          p_decision: string
          p_note?: string
          p_proposal_id: string
          p_school_id: string
        }
        Returns: string
      }
      decide_teacher_reschedule_proposal: {
        Args: {
          p_decision: string
          p_note?: string
          p_proposal_id: string
          p_school_id: string
        }
        Returns: string
      }
      enroll_auto_charge_mandate: {
        Args: {
          p_advance_notice_days: number
          p_evidence?: Json
          p_monthly_cap_cents: number
          raw_token: string
        }
        Returns: string
      }
      fail_email_provider_submission: {
        Args: {
          p_delivery_id: string
          p_provider_error_code?: string
          p_provider_error_message?: string
        }
        Returns: undefined
      }
      fail_sms_provider_submission: {
        Args: {
          p_delivery_id: string
          p_provider_error_code?: string
          p_provider_error_message?: string
        }
        Returns: undefined
      }
      get_auto_charge_enrollment: {
        Args: { raw_token: string }
        Returns: {
          active_mandate_id: string
          advance_notice_days: number
          billing_account_name: string
          currency: string
          current_amount_cents: number
          eligible: boolean
          monthly_cap_cents: number
          payment_method_label: string
          payment_method_last_four: string
          reason: string
          school_name: string
        }[]
      }
      get_automatic_payment_authorization: {
        Args: { raw_token: string }
        Returns: {
          active_mandate_id: string | null
          advance_notice_days: number | null
          billing_account_name: string
          currency: string
          eligible: boolean
          expires_at: string
          monthly_cap_cents: number | null
          payment_method_label: string | null
          payment_method_last_four: string | null
          reason: string | null
          school_name: string
        }[]
      }
      get_billing_approval: {
        Args: { raw_token: string }
        Returns: {
          amount_cents: number
          approval_status: string
          approved_at: string
          billing_account_name: string
          collection_action: string
          collection_method: string
          currency: string
          expires_at: string
          has_newer_request: boolean
          line_items: Json
          payment_status: string
          period_end: string
          period_label: string
          period_start: string
          school_name: string
          student_names: string[]
        }[]
      }
      get_billing_collection_readiness: {
        Args: { p_billing_period_id: string; p_school_id: string }
        Returns: {
          advance_notice_days: number | null
          amount_cents: number
          approval_request_id: string | null
          authorization_source: string
          currency: string
          mandate_id: string | null
          monthly_cap_cents: number | null
          readiness: string
          reason: string | null
          uncovered_categories: string[]
        }[]
      }
      get_client_portal_calendar_accounts: {
        Args: never
        Returns: {
          billing_account_id: string
          school_id: string
          school_name: string
          school_timezone: string
          subscription_active: boolean
        }[]
      }
      get_client_portal_collection_accounts: {
        Args: never
        Returns: {
          accepted_at: string | null
          advance_notice_days: number | null
          billing_account_id: string
          billing_account_name: string
          currency: string | null
          mandate_id: string | null
          mandate_status: string | null
          monthly_cap_cents: number | null
          payment_method_label: string | null
          payment_method_last_four: string | null
          school_id: string
          school_name: string
        }[]
      }
      get_client_portal_family_information: {
        Args: never
        Returns: {
          billing_account_id: string
          billing_account_name: string
          payer_email: string
          payer_name: string
          payer_phone: string | null
          school_id: string
          school_name: string
          student_email: string | null
          student_id: string | null
          student_name: string | null
          student_phone: string | null
        }[]
      }
      get_client_portal_lessons: {
        Args: never
        Returns: {
          ends_at: string
          instrument_name: string | null
          lesson_id: string
          pending_request_id: string | null
          pending_request_status: string | null
          pending_request_type: string | null
          pending_requested_at: string | null
          place_name: string
          product_name: string
          reschedule_allowed: boolean
          reschedule_blocked_reason: string
          school_email: string | null
          school_id: string
          school_name: string
          school_phone: string | null
          school_timezone: string
          starts_at: string
          student_id: string
          student_name: string
          teacher_name: string
        }[]
      }
      get_client_portal_lesson_notes: {
        Args: never
        Returns: {
          family_notes: string
          lesson_id: string
        }[]
      }
      get_client_portal_reschedule_slots: {
        Args: { p_lesson_event_id: string }
        Returns: {
          ends_at: string
          starts_at: string
          teacher_id: string
          teacher_name: string
        }[]
      }
      get_client_portal_statements: {
        Args: never
        Returns: {
          amount_due_cents: number
          approval_status: string | null
          billing_account_id: string
          billing_account_name: string
          billing_period_id: string
          currency: string
          line_items: Json
          payment_status: string | null
          period_end: string
          period_label: string
          period_start: string
          period_status: string
          school_id: string
          school_name: string
        }[]
      }
      get_payer_calendar_subscription: {
        Args: { raw_token: string }
        Returns: {
          ends_at: string
          event_status: string
          lesson_id: string
          place_name: string
          product_name: string
          school_id: string
          school_name: string
          school_timezone: string
          starts_at: string
          student_name: string
          teacher_name: string
          updated_at: string
        }[]
      }
      get_pending_lesson_request_emails: {
        Args: { p_request_id: string }
        Returns: {
          id: string
          idempotency_key: string
          message_text: string
          recipient_email: string
          school_id: string
          subject: string
        }[]
      }
      get_portal_auth_user_id_by_email: {
        Args: { p_email: string }
        Returns: string
      }
      get_sms_consent_state: {
        Args: { p_phone_e164: string; p_school_name: string }
        Returns: string
      }
      has_school_role: {
        Args: { allowed_roles: string[]; target_school_id: string }
        Returns: boolean
      }
      is_current_assigned_teacher: {
        Args: { p_school_id: string; p_teacher_id: string }
        Returns: boolean
      }
      is_platform_admin: { Args: never; Returns: boolean }
      issue_school_onboarding_invitation: {
        Args: {
          p_email: string
          p_expires_at: string
          p_issued_by: string
          p_school_name: string
          p_token_hash: string
        }
        Returns: string
      }
      is_school_member: {
        Args: { target_school_id: string }
        Returns: boolean
      }
      lock_family_billing_period: {
        Args: { p_billing_period_id: string; p_school_id: string }
        Returns: string
      }
      manage_my_notifications: {
        Args: {
          p_action: string
          p_notification_ids: string[]
          p_school_id: string
        }
        Returns: number
      }
      manage_own_lesson_schedule_proposal: {
        Args: {
          p_action: string
          p_local_start?: string
          p_proposal_id: string
          p_reason?: string
          p_school_id: string
        }
        Returns: Json
      }
      mark_lesson_created_email_reconciliation_required: {
        Args: { p_delivery_id: string; p_error_message: string }
        Returns: undefined
      }
      prepare_family_billing_draft: {
        Args: {
          p_billing_account_id: string
          p_month: string
          p_school_id: string
        }
        Returns: string
      }
      get_outstanding_lessons_for_billing_account: {
        Args: { p_billing_account_id: string; p_school_id: string }
        Returns: {
          amount_cents: number
          currency: string
          lesson_event_id: string
          offering_name: string
          service_date: string
          starts_at: string
          student_name: string
        }[]
      }
      prepare_teacher_invitation: {
        Args: {
          p_email: string
          p_profile_id: string
          p_school_id: string
          p_teacher_id: string
        }
        Returns: {
          delivery_id: string
          idempotency_key: string
          recipient_email: string
          school_name: string
          teacher_name: string
        }[]
      }
      preview_client_lesson_change_policy_base: {
        Args: { p_lesson_event_id: string; p_request_type: string }
        Returns: Json
      }
      preview_client_lesson_change_request: {
        Args: { p_lesson_event_id: string; p_request_type: string }
        Returns: Json
      }
      preview_lesson_event_billing_disposition: {
        Args: {
          p_as_of?: string
          p_lesson_event_id: string
          p_school_id: string
        }
        Returns: Json
      }
      propose_or_reschedule_assigned_lesson_as_teacher: {
        Args: {
          p_lesson_event_id: string
          p_local_start: string
          p_reason: string
          p_school_id: string
        }
        Returns: Json
      }
      propose_or_reschedule_assigned_lesson_as_teacher_v2: {
        Args: {
          p_lesson_event_id: string
          p_local_start: string
          p_reason_code: string
          p_reason_detail?: string | null
          p_school_id: string
        }
        Returns: Json
      }
      prune_security_rate_limit_buckets: { Args: never; Returns: number }
      publish_default_cancellation_policy: {
        Args: {
          p_cancel_cutoff_hours: number
          p_late_guidance: string
          p_late_lesson_resolution: string
          p_late_reschedule_fee_cents: number
          p_must_keep_assigned_teacher: boolean
          p_name: string
          p_replacement_window_days: number
          p_reschedule_cutoff_hours: number
          p_school_id: string
          p_timely_disposition: string
          p_timely_guidance: string
        }
        Returns: string
      }
      queue_billing_rhythm_reminders: { Args: never; Returns: number }
      queue_payer_response_notifications: {
        Args: {
          p_kind: string
          p_note?: string
          p_request: Database["public"]["Tables"]["billing_approval_requests"]["Row"]
        }
        Returns: undefined
      }
      record_early_access_signup: {
        Args: { p_email: string; p_name?: string; p_school_name?: string }
        Returns: undefined
      }
      record_school_onboarding_invitation_delivery: {
        Args: {
          p_invitation_id: string
          p_provider_email_id?: string | null
          p_provider_error_code?: string | null
          p_status: string
        }
        Returns: undefined
      }
      record_invoice_settlement_entry: {
        Args: {
          p_amount_cents: number
          p_billing_account_id: string
          p_billing_period_id: string
          p_created_by: string
          p_entry_type: string
          p_method: string | null
          p_note: string | null
          p_occurred_at: string
          p_reference: string | null
          p_school_id: string
          p_source_entry_id: string | null
        }
        Returns: string
      }
      apply_invoice_refund_event: {
        Args: {
          p_failure_message: string | null
          p_payment_refund_id: string
          p_provider_account_id: string
          p_provider_event_id: string
          p_provider_refund_id: string
          p_status: string
        }
        Returns: undefined
      }
      record_lesson_created_email_submission: {
        Args: {
          p_delivery_id: string
          p_error_code?: string
          p_error_message?: string
          p_provider_email_id?: string
        }
        Returns: string
      }
      record_lesson_outcome: {
        Args: {
          p_lesson_event_id: string
          p_outcome: string
          p_school_id: string
          p_staff_notes?: string
        }
        Returns: undefined
      }
      record_lesson_outcome_with_notes: {
        Args: {
          p_family_notes?: string
          p_lesson_event_id: string
          p_outcome: string
          p_school_id: string
          p_staff_notes?: string
        }
        Returns: undefined
      }
      record_lesson_request_email_submission: {
        Args: {
          p_delivery_id: string
          p_error_code?: string
          p_error_message?: string
          p_provider_email_id?: string
        }
        Returns: boolean
      }
      record_public_sms_opt_in: {
        Args: {
          p_full_name: string
          p_phone_e164: string
          p_school_name: string
        }
        Returns: string
      }
      record_resend_delivery_event: {
        Args: {
          p_event_type: string
          p_occurred_at: string
          p_provider_email_id: string
          p_provider_event_id: string
          p_recipient_email?: string
        }
        Returns: string
      }
      record_twilio_delivery_status: {
        Args: {
          p_event_fingerprint: string
          p_provider_error_code: string
          p_provider_message_sid: string
          p_provider_status: string
        }
        Returns: string
      }
      record_twilio_sms_consent_event: {
        Args: {
          p_event_fingerprint: string
          p_event_type: string
          p_messaging_service_sid: string
          p_phone_e164: string
          p_provider_message_sid: string
        }
        Returns: string
      }
      reject_billing_request: {
        Args: { p_note?: string; p_reason_code: string; raw_token: string }
        Returns: string
      }
      reject_client_portal_billing_request: {
        Args: {
          p_billing_period_id: string
          p_note?: string
          p_reason_code: string
          p_school_id: string
        }
        Returns: Json
      }
      remove_billing_adjustment: {
        Args: {
          p_adjustment_id: string
          p_billing_period_id: string
          p_school_id: string
        }
        Returns: undefined
      }
      remove_source_from_billing_draft: {
        Args: {
          p_billing_period_id: string
          p_line_item_id: string
          p_reason?: string
          p_school_id: string
        }
        Returns: string
      }
      replace_teacher_weekly_availability: {
        Args: { p_blocks: Json; p_school_id: string; p_teacher_id: string }
        Returns: undefined
      }
      report_owner_notification_email_problem: {
        Args: { p_delivery_id: string }
        Returns: string
      }
      report_student_reschedule_request_to_owner: {
        Args: {
          p_lesson_event_id: string
          p_note?: string
          p_school_id: string
        }
        Returns: undefined
      }
      reschedule_assigned_lesson_as_teacher: {
        Args: {
          p_lesson_event_id: string
          p_local_start: string
          p_reason: string
          p_school_id: string
        }
        Returns: Json
      }
      retire_family_service_location: {
        Args: { p_billing_account_id: string; p_school_id: string }
        Returns: string
      }
      reschedule_lesson_as_owner: {
        Args: {
          p_allow_outside_availability?: boolean
          p_lesson_event_id: string
          p_local_start: string
          p_place_id: string
          p_reason: string
          p_school_id: string
          p_source: string
          p_teacher_id: string
        }
        Returns: Json
      }
      reschedule_lesson_as_owner_v2: {
        Args: {
          p_allow_outside_availability?: boolean
          p_lesson_event_id: string
          p_local_start: string
          p_place_id: string
          p_reason_code: string
          p_reason_detail?: string | null
          p_school_id: string
          p_source: string
          p_teacher_id: string
        }
        Returns: Json
      }
      reschedule_client_portal_lesson_to_open_slot: {
        Args: {
          p_lesson_event_id: string
          p_starts_at: string
          p_teacher_id: string
        }
        Returns: Json
      }
      resolve_owner_lesson_change_request: {
        Args: {
          p_adjustment_amount_cents: number
          p_adjustment_kind: string | null
          p_decision: string
          p_lesson_resolution: string | null
          p_reason: string | null
          p_request_id: string
          p_school_id: string
        }
        Returns: Json
      }
      resolve_lesson_change_request: {
        Args: {
          p_actual_outcome?: Json | null
          p_internal_reason?: string | null
          p_request_disposition: string
          p_request_id: string
          p_school_id: string
        }
        Returns: Json
      }
      retry_billing_approval_email_delivery: {
        Args: {
          p_approval_request_id: string
          p_body_sha256: string
          p_expires_at: string
          p_school_id: string
          p_token_hash: string
        }
        Returns: {
          email_delivery_id: string
          from_address: string
          idempotency_key: string
          recipient_email: string
          subject: string
        }[]
      }
      prepare_billing_statement_notice: {
        Args: {
          p_body_sha256: string
          p_billing_period_id: string
          p_from_address: string
          p_school_id: string
          p_subject: string
        }
        Returns: {
          idempotency_key: string
          notice_delivery_id: string
          recipient_email: string
        }[]
      }
      complete_billing_statement_notice_submission: {
        Args: { p_delivery_id: string; p_provider_email_id: string }
        Returns: undefined
      }
      fail_billing_statement_notice_submission: {
        Args: { p_code?: string; p_delivery_id: string }
        Returns: undefined
      }
      mark_billing_statement_notice_reconciliation_required: {
        Args: { p_delivery_id: string }
        Returns: undefined
      }
      record_platform_incident: {
        Args: {
          p_fingerprint: string
          p_metadata?: Json
          p_provider: string
          p_school_id?: string | null
          p_severity: string
          p_source_id?: string | null
          p_source_kind: string
          p_summary: string
          p_title: string
        }
        Returns: string
      }
      revise_submitted_billing_period: {
        Args: { p_billing_period_id: string; p_school_id: string }
        Returns: string
      }
      revoke_auto_charge_mandate: {
        Args: { p_evidence?: Json; raw_token: string }
        Returns: string
      }
      revoke_client_portal_auto_charge_mandate: {
        Args: { p_billing_account_id: string; p_school_id: string }
        Returns: string
      }
      revoke_client_portal_calendar_subscription: {
        Args: { p_school_id: string }
        Returns: boolean
      }
      rotate_client_portal_calendar_subscription: {
        Args: { p_school_id: string }
        Returns: string
      }
      schedule_service_entitlement: {
        Args: {
          p_allow_outside_availability?: boolean
          p_entitlement_id: string
          p_local_start: string
          p_notes?: string
          p_override_reason?: string
          p_place_id: string
          p_school_id: string
          p_teacher_id: string
        }
        Returns: string
      }
      schedule_service_entitlement_with_instrument: {
        Args: {
          p_allow_outside_availability?: boolean
          p_entitlement_id: string
          p_instrument_id: string
          p_local_start: string
          p_notes?: string
          p_override_reason?: string
          p_place_id: string
          p_school_id: string
          p_teacher_id: string
        }
        Returns: string
      }
      set_invoice_collection_method: {
        Args: {
          p_billing_period_id: string
          p_collection_method: string
          p_school_id: string
        }
        Returns: undefined
      }
      set_billing_account_cancellation_override: {
        Args: {
          p_billing_account_id: string
          p_effective_until?: string
          p_private_reason: string
          p_refund_portal_mode: string
          p_school_id: string
          p_timely_approval_mode: string
        }
        Returns: string
      }
      set_lesson_reschedule_permission: {
        Args: {
          p_allowed: boolean
          p_blocked_reason?: string
          p_lesson_event_id: string
          p_school_id: string
        }
        Returns: undefined
      }
      set_lesson_service_entitlement_status: {
        Args: {
          p_entitlement_id: string
          p_reason: string
          p_school_id: string
          p_status: string
        }
        Returns: undefined
      }
      set_school_family_cancellation_settings: {
        Args: {
          p_refund_portal_mode: string
          p_school_id: string
          p_timely_approval_mode: string
        }
        Returns: Json
      }
      set_school_instrument_catalog: {
        Args: { p_names: string[]; p_school_id: string }
        Returns: undefined
      }
      set_teacher_scheduling_settings:
        | {
            Args: {
              p_can_manage_own_availability: boolean
              p_scheduling_authority: string
              p_school_id: string
              p_teacher_id: string
            }
            Returns: undefined
          }
        | {
            Args: {
              p_can_manage_own_availability: boolean
              p_outside_availability_policy: string
              p_scheduling_authority: string
              p_school_id: string
              p_teacher_id: string
            }
            Returns: undefined
          }
      set_teacher_self_reschedule_permission: {
        Args: { p_allowed: boolean; p_school_id: string; p_teacher_id: string }
        Returns: undefined
      }
      shares_school_with: {
        Args: { target_profile_id: string }
        Returns: boolean
      }
      submit_client_lesson_change_action: {
        Args: {
          p_lesson_event_id: string
          p_request_type: string
          p_requested_resolution: string
        }
        Returns: Json
      }
      submit_client_lesson_change_request: {
        Args: {
          p_lesson_event_id: string
          p_request_type: string
          p_requested_resolution: string
        }
        Returns: Json
      }
      submit_client_lesson_change_request_with_note: {
        Args: {
          p_lesson_event_id: string
          p_request_note?: string
          p_request_type: string
          p_requested_resolution: string
        }
        Returns: Json
      }
      submit_client_lesson_change_without_policy: {
        Args: {
          p_lesson_event_id: string
          p_request_type: string
          p_requested_resolution: string
        }
        Returns: Json
      }
      submit_assigned_teacher_cancellation: {
        Args: {
          p_lesson_event_id: string
          p_request_note?: string
          p_school_id: string
        }
        Returns: Json
      }
      get_my_school_capabilities: {
        Args: { p_school_id: string }
        Returns: string[]
      }
      get_owner_portal_reschedule_slots: {
        Args: { p_lesson_event_id: string; p_school_id: string }
        Returns: {
          ends_at: string
          starts_at: string
          teacher_id: string
          teacher_name: string
        }[]
      }
      has_school_capability: {
        Args: { p_capability: string; p_school_id: string }
        Returns: boolean
      }
      submit_school_cancellation: {
        Args: {
          p_lesson_event_id: string
          p_request_note: string
          p_school_id: string
        }
        Returns: Json
      }
      sync_cancellation_policy_outcomes_from_rules: {
        Args: { p_policy_version_id: string }
        Returns: undefined
      }
      unlock_unsubmitted_billing_period: {
        Args: { p_billing_period_id: string; p_school_id: string }
        Returns: string
      }
      update_billing_contact_email: {
        Args: {
          p_billing_account_id: string
          p_email: string
          p_school_id: string
        }
        Returns: number
      }
      update_payer_record: {
        Args: {
          p_account_name: string
          p_billing_account_id: string
          p_email: string
          p_first_name: string
          p_last_name: string
          p_phone: string
          p_school_id: string
        }
        Returns: number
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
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
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
