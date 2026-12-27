export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      feature_usage: {
        Row: {
          id: string
          profile_id: string
          capability: string
          period_start: string
          used: number
          updated_at: string
        }
        Insert: {
          id?: string
          profile_id: string
          capability: string
          period_start: string
          used?: number
          updated_at?: string
        }
        Update: {
          id?: string
          profile_id?: string
          capability?: string
          period_start?: string
          used?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feature_usage_profile_id_fkey"
            columns: ["profile_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      // Migration 0042: counts only, no personal data.
      monthly_plan_counts: {
        Row: {
          month: string
          taken_at: string
          paying_pro: number
          paying_pro_plus: number
          courtesy: number
        }
        Insert: {
          month: string
          taken_at?: string
          paying_pro: number
          paying_pro_plus: number
          courtesy: number
        }
        Update: {
          month?: string
          taken_at?: string
          paying_pro?: number
          paying_pro_plus?: number
          courtesy?: number
        }
        Relationships: []
      }
      smart_order_runs: {
        Row: {
          id: string
          created_at: string
          source: "claude" | "fallback"
          reason: string | null
          duration_ms: number | null
          track_count: number | null
          // Migration 0040: counts only, no personal data.
          attempts: number | null
          repaired: boolean | null
          answer_problem: "unparsed" | "mismatch" | null
          ids_missing: number | null
          ids_unknown: number | null
          ids_duplicated: number | null
        }
        Insert: {
          id?: string
          created_at?: string
          source: "claude" | "fallback"
          reason?: string | null
          duration_ms?: number | null
          track_count?: number | null
          // Migration 0040: counts only, no personal data.
          attempts?: number | null
          repaired?: boolean | null
          answer_problem?: "unparsed" | "mismatch" | null
          ids_missing?: number | null
          ids_unknown?: number | null
          ids_duplicated?: number | null
        }
        Update: {
          id?: string
          created_at?: string
          source?: "claude" | "fallback"
          reason?: string | null
          duration_ms?: number | null
          track_count?: number | null
          // Migration 0040: counts only, no personal data.
          attempts?: number | null
          repaired?: boolean | null
          answer_problem?: "unparsed" | "mismatch" | null
          ids_missing?: number | null
          ids_unknown?: number | null
          ids_duplicated?: number | null
        }
        Relationships: []
      }
      // Migration 0039: the server's record of a signed-in person's analytics
      // answer. Personal data: exported with the account, deleted with it.
      analytics_consent_records: {
        Row: {
          id: string
          profile_id: string
          created_at: string
          decision: "granted" | "denied"
          policy_version: string
        }
        Insert: {
          id?: string
          profile_id: string
          created_at?: string
          decision: "granted" | "denied"
          policy_version: string
        }
        Update: {
          id?: string
          profile_id?: string
          created_at?: string
          decision?: "granted" | "denied"
          policy_version?: string
        }
        Relationships: []
      }
      // Migration 0038: short-lived markers for a cancelled smart ordering, so
      // the in-flight request knows not to charge it. No personal data.
      smart_order_cancellations: {
        Row: {
          order_id: string
          created_at: string
        }
        Insert: {
          order_id: string
          created_at?: string
        }
        Update: {
          order_id?: string
          created_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          workos_user_id: string
          email: string
          preferred_locale: string | null
          key_notation: string | null
          suspended_at: string | null
          // Migration 0031. NULL = active. A timestamp means the grace period
          // is running; it does NOT mean the account is locked.
          deletion_requested_at: string | null
          // Migration 0033: presence. last_seen_at is written on dashboard
          // visits (updated_at also bumps on Stripe webhooks, so it lies).
          last_seen_at: string | null
          last_seen_country: string | null
          // Migration 0034: first touch (lote 20). NULL recorded_at = unknown —
          // no consent, or signed up before it was measured. See lib/attribution.
          first_touch_source: string | null
          first_touch_medium: string | null
          first_touch_campaign: string | null
          first_touch_referrer: string | null
          first_touch_landing: string | null
          first_touch_at: string | null
          first_touch_recorded_at: string | null
          heard_from: string | null
          heard_from_shown_at: string | null
          heard_from_answered_at: string | null
          plan: string
          plan_status: string | null
          plan_current_period_end: string | null
          plan_cancel_at: string | null
          plan_cancellation_feedback: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workos_user_id: string
          email: string
          preferred_locale?: string | null
          key_notation?: string | null
          suspended_at?: string | null
          deletion_requested_at?: string | null
          last_seen_at?: string | null
          last_seen_country?: string | null
          first_touch_source?: string | null
          first_touch_medium?: string | null
          first_touch_campaign?: string | null
          first_touch_referrer?: string | null
          first_touch_landing?: string | null
          first_touch_at?: string | null
          first_touch_recorded_at?: string | null
          heard_from?: string | null
          heard_from_shown_at?: string | null
          heard_from_answered_at?: string | null
          plan?: string
          plan_status?: string | null
          plan_current_period_end?: string | null
          plan_cancel_at?: string | null
          plan_cancellation_feedback?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workos_user_id?: string
          email?: string
          preferred_locale?: string | null
          key_notation?: string | null
          suspended_at?: string | null
          deletion_requested_at?: string | null
          last_seen_at?: string | null
          last_seen_country?: string | null
          first_touch_source?: string | null
          first_touch_medium?: string | null
          first_touch_campaign?: string | null
          first_touch_referrer?: string | null
          first_touch_landing?: string | null
          first_touch_at?: string | null
          first_touch_recorded_at?: string | null
          heard_from?: string | null
          heard_from_shown_at?: string | null
          heard_from_answered_at?: string | null
          plan?: string
          plan_status?: string | null
          plan_current_period_end?: string | null
          plan_cancel_at?: string | null
          plan_cancellation_feedback?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      // Migration 0027. No Relationships entry, and that is not an omission:
      // `target_profile_id` is deliberately not a foreign key, because the row
      // recording a deletion has to outlive the profile it names.
      admin_audit_log: {
        Row: {
          id: string
          actor_email: string
          action: string
          target_profile_id: string | null
          target_email: string | null
          detail: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          actor_email: string
          action: string
          target_profile_id?: string | null
          target_email?: string | null
          detail?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          actor_email?: string
          action?: string
          target_profile_id?: string | null
          target_email?: string | null
          detail?: Json | null
          created_at?: string
        }
        Relationships: []
      }
      // Migration 0030. The queue for the rights that are not a button.
      //
      // `profile_id` IS a foreign key here, with a cascade — the opposite of
      // `admin_audit_log` above, and for the opposite reason: that table records
      // something done *to* a person and must outlive them, this one serves a
      // person and is moot once they are gone.
      privacy_requests: {
        Row: {
          id: string
          profile_id: string
          kind: string
          details: string | null
          requester_email: string | null
          status: string
          due_at: string
          resolved_at: string | null
          resolution_note: string | null
          created_at: string
        }
        Insert: {
          id?: string
          profile_id: string
          kind: string
          details?: string | null
          requester_email?: string | null
          status?: string
          due_at: string
          resolved_at?: string | null
          resolution_note?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          profile_id?: string
          kind?: string
          details?: string | null
          requester_email?: string | null
          status?: string
          due_at?: string
          resolved_at?: string | null
          resolution_note?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_requests_profile_id_fkey"
            columns: ["profile_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_events: {
        Row: {
          id: string
          type: string
          profile_id: string | null
          payload: Json | null
          processed_at: string
        }
        Insert: {
          id: string
          type: string
          profile_id?: string | null
          payload?: Json | null
          processed_at?: string
        }
        Update: {
          id?: string
          type?: string
          profile_id?: string | null
          payload?: Json | null
          processed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_events_profile_id_fkey"
            columns: ["profile_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      set_collaborators: {
        Row: {
          id: string
          playlist_id: string
          invited_email: string
          invited_by: string
          created_at: string
        }
        Insert: {
          id?: string
          playlist_id: string
          invited_email: string
          invited_by: string
          created_at?: string
        }
        Update: {
          id?: string
          playlist_id?: string
          invited_email?: string
          invited_by?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "set_collaborators_playlist_id_fkey"
            columns: ["playlist_id"]
            referencedRelation: "playlists"
            referencedColumns: ["id"]
            isOneToOne: false
          },
          {
            foreignKeyName: "set_collaborators_invited_by_fkey"
            columns: ["invited_by"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
            isOneToOne: false
          },
        ]
      }
      set_suggestions: {
        Row: {
          id: string
          playlist_id: string
          author_id: string
          track_id: string | null
          body: string
          resolved_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          playlist_id: string
          author_id: string
          track_id?: string | null
          body: string
          resolved_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          playlist_id?: string
          author_id?: string
          track_id?: string | null
          body?: string
          resolved_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "set_suggestions_playlist_id_fkey"
            columns: ["playlist_id"]
            referencedRelation: "playlists"
            referencedColumns: ["id"]
            isOneToOne: false
          },
          {
            foreignKeyName: "set_suggestions_author_id_fkey"
            columns: ["author_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
            isOneToOne: false
          },
        ]
      }
      playlist_versions: {
        Row: {
          id: string
          playlist_id: string
          kind: string
          tracks: Json
          set_score: number | null
          created_at: string
        }
        Insert: {
          id?: string
          playlist_id: string
          kind: string
          tracks: Json
          set_score?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          playlist_id?: string
          kind?: string
          tracks?: Json
          set_score?: number | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlist_versions_playlist_id_fkey"
            columns: ["playlist_id"]
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      curve_templates: {
        Row: {
          id: string
          user_id: string
          name: string
          anchors: Json
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          anchors: Json
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          anchors?: Json
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curve_templates_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      playlists: {
        Row: {
          edit_lock_holder: string | null
          edit_lock_taken_at: string | null
          id: string
          user_id: string
          name: string
          description: string | null
          genre: Database["public"]["Enums"]["playlist_genre"] | null
          context: Database["public"]["Enums"]["playlist_context"] | null
          import_source: string | null
          source_header: Json | null
          slot_start_minutes: number | null
          slot_end_minutes: number | null
          target_shape: string | null
          target_template_id: string | null
          venue: string | null
          custom_context_id: string | null
          custom_genre_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          edit_lock_holder?: string | null
          edit_lock_taken_at?: string | null
          id?: string
          user_id: string
          name: string
          description?: string | null
          genre?: Database["public"]["Enums"]["playlist_genre"] | null
          context?: Database["public"]["Enums"]["playlist_context"] | null
          import_source?: string | null
          source_header?: Json | null
          slot_start_minutes?: number | null
          slot_end_minutes?: number | null
          target_shape?: string | null
          target_template_id?: string | null
          venue?: string | null
          custom_context_id?: string | null
          custom_genre_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          edit_lock_holder?: string | null
          edit_lock_taken_at?: string | null
          id?: string
          user_id?: string
          name?: string
          description?: string | null
          genre?: Database["public"]["Enums"]["playlist_genre"] | null
          context?: Database["public"]["Enums"]["playlist_context"] | null
          import_source?: string | null
          source_header?: Json | null
          slot_start_minutes?: number | null
          slot_end_minutes?: number | null
          target_shape?: string | null
          target_template_id?: string | null
          venue?: string | null
          custom_context_id?: string | null
          custom_genre_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlists_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tracks: {
        Row: {
          id: string
          playlist_id: string
          position: number
          artist: string
          name: string
          bpm: number | null
          energy_score: number | null
          source_uri: string | null
          musical_key: string | null
          musical_key_source: string | null
          genre: string | null
          comment: string | null
          duration_seconds: number | null
          perceived_db: number | null
          audio_features: Json | null
          source_payload: string | null
          source_payload_format: string | null
          energy_source: string | null
          created_at: string
        }
        Insert: {
          id?: string
          playlist_id: string
          position: number
          artist: string
          name: string
          bpm?: number | null
          energy_score?: number | null
          source_uri?: string | null
          musical_key?: string | null
          musical_key_source?: string | null
          genre?: string | null
          comment?: string | null
          duration_seconds?: number | null
          perceived_db?: number | null
          audio_features?: Json | null
          source_payload?: string | null
          source_payload_format?: string | null
          energy_source?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          playlist_id?: string
          position?: number
          artist?: string
          name?: string
          bpm?: number | null
          energy_score?: number | null
          source_uri?: string | null
          musical_key?: string | null
          musical_key_source?: string | null
          genre?: string | null
          comment?: string | null
          duration_seconds?: number | null
          perceived_db?: number | null
          audio_features?: Json | null
          source_payload?: string | null
          source_payload_format?: string | null
          energy_source?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tracks_playlist_id_fkey"
            columns: ["playlist_id"]
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      user_contexts: {
        Row: {
          id: string
          user_id: string
          name: string
          behaves_like: Database["public"]["Enums"]["playlist_context"]
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          behaves_like: Database["public"]["Enums"]["playlist_context"]
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          behaves_like?: Database["public"]["Enums"]["playlist_context"]
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_contexts_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_genres: {
        Row: {
          id: string
          user_id: string
          name: string
          behaves_like: Database["public"]["Enums"]["playlist_genre"]
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          behaves_like: Database["public"]["Enums"]["playlist_genre"]
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          behaves_like?: Database["public"]["Enums"]["playlist_genre"]
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_genres_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      analyses: {
        Row: {
          id: string
          playlist_id: string
          user_id: string
          genre: Database["public"]["Enums"]["playlist_genre"]
          context: Database["public"]["Enums"]["playlist_context"]
          set_score: number
          curve: Json | null
          issues: Json | null
          breakdown: Json | null
          suggested_order: Json | null
          suggested_score: number | null
          input_hash: string
          algorithm_version: number
          created_at: string
        }
        Insert: {
          id?: string
          playlist_id: string
          user_id: string
          genre: Database["public"]["Enums"]["playlist_genre"]
          context: Database["public"]["Enums"]["playlist_context"]
          set_score: number
          curve: Json
          issues: Json
          breakdown: Json
          suggested_order?: Json | null
          suggested_score?: number | null
          input_hash: string
          algorithm_version?: number
          created_at?: string
        }
        Update: {
          id?: string
          playlist_id?: string
          user_id?: string
          genre?: Database["public"]["Enums"]["playlist_genre"]
          context?: Database["public"]["Enums"]["playlist_context"]
          set_score?: number
          curve?: Json
          issues?: Json
          breakdown?: Json
          suggested_order?: Json | null
          suggested_score?: number | null
          input_hash?: string
          algorithm_version?: number
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "analyses_playlist_id_fkey"
            columns: ["playlist_id"]
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analyses_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: Record<string, never>
    Functions: {
      /** Atomic "increment only while under the limit" — see migration 0014. */
      consume_feature_quota: {
        Args: {
          p_profile_id: string
          p_capability: string
          p_period_start: string
          p_limit: number
        }
        Returns: number
      }
      /** Atomic "increment only while under the limit" — see migration 0029. */
      consume_rate_limit: {
        Args: {
          p_key: string
          p_window_start: string
          p_limit: number
        }
        Returns: number
      }
    }
    Enums: {
      playlist_context: "opening" | "main" | "closing"
      playlist_genre:
        | "house"
        | "deep-house"
        | "organic-house"
        | "disco-house"
        | "tech-house"
        | "techno"
        | "hard-techno"
        | "melodic-techno"
        | "progressive"
        | "trance"
        | "psy-trance"
        | "bounce"
    }
    CompositeTypes: Record<string, never>
  }
}
