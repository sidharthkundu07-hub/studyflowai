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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      blocked_users: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      competitive_badges: {
        Row: {
          badge_key: string
          badge_name: string
          description: string
          earned_at: string
          id: string
          meta: Json
          user_id: string
        }
        Insert: {
          badge_key: string
          badge_name: string
          description: string
          earned_at?: string
          id?: string
          meta?: Json
          user_id: string
        }
        Update: {
          badge_key?: string
          badge_name?: string
          description?: string
          earned_at?: string
          id?: string
          meta?: Json
          user_id?: string
        }
        Relationships: []
      }
      competitive_focus_sessions: {
        Row: {
          competitive_profile_id: string | null
          completed: boolean
          created_at: string
          distraction_free: boolean
          duration_minutes: number
          id: string
          mode: string
          session_date: string
          subject_name: string | null
          target_minutes: number
          topic_name: string | null
          user_id: string
        }
        Insert: {
          competitive_profile_id?: string | null
          completed?: boolean
          created_at?: string
          distraction_free?: boolean
          duration_minutes?: number
          id?: string
          mode?: string
          session_date?: string
          subject_name?: string | null
          target_minutes?: number
          topic_name?: string | null
          user_id: string
        }
        Update: {
          competitive_profile_id?: string | null
          completed?: boolean
          created_at?: string
          distraction_free?: boolean
          duration_minutes?: number
          id?: string
          mode?: string
          session_date?: string
          subject_name?: string | null
          target_minutes?: number
          topic_name?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "competitive_focus_sessions_competitive_profile_id_fkey"
            columns: ["competitive_profile_id"]
            isOneToOne: false
            referencedRelation: "competitive_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      competitive_profiles: {
        Row: {
          ai_insights: Json
          created_at: string
          custom_exam_name: string | null
          daily_study_hours: number
          daily_topic_goal: number
          exam_type: string
          id: string
          pressure_level: string
          quick_focus_enabled: boolean
          recovery_plan: string | null
          roadmap_summary: Json
          syllabus_source: string
          target_date: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          ai_insights?: Json
          created_at?: string
          custom_exam_name?: string | null
          daily_study_hours?: number
          daily_topic_goal?: number
          exam_type?: string
          id?: string
          pressure_level?: string
          quick_focus_enabled?: boolean
          recovery_plan?: string | null
          roadmap_summary?: Json
          syllabus_source?: string
          target_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_insights?: Json
          created_at?: string
          custom_exam_name?: string | null
          daily_study_hours?: number
          daily_topic_goal?: number
          exam_type?: string
          id?: string
          pressure_level?: string
          quick_focus_enabled?: boolean
          recovery_plan?: string | null
          roadmap_summary?: Json
          syllabus_source?: string
          target_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      competitive_quiz_attempts: {
        Row: {
          accuracy_percent: number
          competitive_profile_id: string | null
          correct_answers: number
          created_at: string
          difficulty_level: string
          id: string
          speed_rating: string
          subject_name: string
          suggestions: Json
          time_spent_minutes: number
          topic_name: string
          total_questions: number
          user_id: string
          weak_areas: Json
        }
        Insert: {
          accuracy_percent?: number
          competitive_profile_id?: string | null
          correct_answers?: number
          created_at?: string
          difficulty_level?: string
          id?: string
          speed_rating?: string
          subject_name: string
          suggestions?: Json
          time_spent_minutes?: number
          topic_name: string
          total_questions?: number
          user_id: string
          weak_areas?: Json
        }
        Update: {
          accuracy_percent?: number
          competitive_profile_id?: string | null
          correct_answers?: number
          created_at?: string
          difficulty_level?: string
          id?: string
          speed_rating?: string
          subject_name?: string
          suggestions?: Json
          time_spent_minutes?: number
          topic_name?: string
          total_questions?: number
          user_id?: string
          weak_areas?: Json
        }
        Relationships: [
          {
            foreignKeyName: "competitive_quiz_attempts_competitive_profile_id_fkey"
            columns: ["competitive_profile_id"]
            isOneToOne: false
            referencedRelation: "competitive_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      competitive_syllabus_items: {
        Row: {
          chapter_name: string
          competitive_profile_id: string
          completion_percent: number
          created_at: string
          difficulty_level: string
          estimated_hours: number
          id: string
          mastery_score: number
          notes: string | null
          priority_level: string
          status: string
          subject_name: string
          target_day: string | null
          target_week: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          chapter_name: string
          competitive_profile_id: string
          completion_percent?: number
          created_at?: string
          difficulty_level?: string
          estimated_hours?: number
          id?: string
          mastery_score?: number
          notes?: string | null
          priority_level?: string
          status?: string
          subject_name: string
          target_day?: string | null
          target_week?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          chapter_name?: string
          competitive_profile_id?: string
          completion_percent?: number
          created_at?: string
          difficulty_level?: string
          estimated_hours?: number
          id?: string
          mastery_score?: number
          notes?: string | null
          priority_level?: string
          status?: string
          subject_name?: string
          target_day?: string | null
          target_week?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "competitive_syllabus_items_competitive_profile_id_fkey"
            columns: ["competitive_profile_id"]
            isOneToOne: false
            referencedRelation: "competitive_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_messages: {
        Row: {
          attachment_name: string | null
          attachment_type: string | null
          attachment_url: string | null
          content: string | null
          created_at: string
          deleted_for_everyone: boolean
          deleted_for_receiver: boolean
          deleted_for_sender: boolean
          edited_at: string | null
          id: string
          read_at: string | null
          receiver_id: string
          sender_id: string
        }
        Insert: {
          attachment_name?: string | null
          attachment_type?: string | null
          attachment_url?: string | null
          content?: string | null
          created_at?: string
          deleted_for_everyone?: boolean
          deleted_for_receiver?: boolean
          deleted_for_sender?: boolean
          edited_at?: string | null
          id?: string
          read_at?: string | null
          receiver_id: string
          sender_id: string
        }
        Update: {
          attachment_name?: string | null
          attachment_type?: string | null
          attachment_url?: string | null
          content?: string | null
          created_at?: string
          deleted_for_everyone?: boolean
          deleted_for_receiver?: boolean
          deleted_for_sender?: boolean
          edited_at?: string | null
          id?: string
          read_at?: string | null
          receiver_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      focus_history: {
        Row: {
          created_at: string
          duration_minutes: number
          id: string
          session_date: string
          user_id: string
        }
        Insert: {
          created_at?: string
          duration_minutes: number
          id?: string
          session_date?: string
          user_id: string
        }
        Update: {
          created_at?: string
          duration_minutes?: number
          id?: string
          session_date?: string
          user_id?: string
        }
        Relationships: []
      }
      friend_requests: {
        Row: {
          created_at: string
          id: string
          receiver_id: string
          sender_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          receiver_id: string
          sender_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          receiver_id?: string
          sender_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          exam_name: string | null
          id: string
          last_seen_at: string | null
          onboarding_complete: boolean
          study_end_time: string | null
          study_start_time: string | null
          target_date: string | null
          target_score: string | null
          updated_at: string
          user_id: string
          username: string | null
          username_changed_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          exam_name?: string | null
          id?: string
          last_seen_at?: string | null
          onboarding_complete?: boolean
          study_end_time?: string | null
          study_start_time?: string | null
          target_date?: string | null
          target_score?: string | null
          updated_at?: string
          user_id: string
          username?: string | null
          username_changed_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          exam_name?: string | null
          id?: string
          last_seen_at?: string | null
          onboarding_complete?: boolean
          study_end_time?: string | null
          study_start_time?: string | null
          target_date?: string | null
          target_score?: string | null
          updated_at?: string
          user_id?: string
          username?: string | null
          username_changed_at?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      question_papers: {
        Row: {
          chapter: string
          class_name: string
          created_at: string
          difficulty: string
          id: string
          paper_data: Json
          subject: string
          total_marks: number
          user_id: string
        }
        Insert: {
          chapter: string
          class_name: string
          created_at?: string
          difficulty?: string
          id?: string
          paper_data: Json
          subject: string
          total_marks: number
          user_id: string
        }
        Update: {
          chapter?: string
          class_name?: string
          created_at?: string
          difficulty?: string
          id?: string
          paper_data?: Json
          subject?: string
          total_marks?: number
          user_id?: string
        }
        Relationships: []
      }
      quiz_results: {
        Row: {
          chapter: string
          class_name: string
          correct_answers: number
          created_at: string
          difficulty: string
          id: string
          questions_data: Json | null
          score_percent: number
          subject: string
          total_questions: number
          user_id: string
        }
        Insert: {
          chapter: string
          class_name: string
          correct_answers: number
          created_at?: string
          difficulty?: string
          id?: string
          questions_data?: Json | null
          score_percent: number
          subject: string
          total_questions: number
          user_id: string
        }
        Update: {
          chapter?: string
          class_name?: string
          correct_answers?: number
          created_at?: string
          difficulty?: string
          id?: string
          questions_data?: Json | null
          score_percent?: number
          subject?: string
          total_questions?: number
          user_id?: string
        }
        Relationships: []
      }
      subjects: {
        Row: {
          created_at: string
          difficulty: string
          id: string
          name: string
          notes: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          difficulty?: string
          id?: string
          name: string
          notes?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          difficulty?: string
          id?: string
          name?: string
          notes?: string | null
          user_id?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          created_at: string
          difficulty: string
          due_date: string | null
          id: string
          status: string
          subject_id: string | null
          title: string
          updated_at: string
          user_id: string
          weightage: string
        }
        Insert: {
          created_at?: string
          difficulty?: string
          due_date?: string | null
          id?: string
          status?: string
          subject_id?: string | null
          title: string
          updated_at?: string
          user_id: string
          weightage?: string
        }
        Update: {
          created_at?: string
          difficulty?: string
          due_date?: string | null
          id?: string
          status?: string
          subject_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          weightage?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      typing_indicators: {
        Row: {
          id: string
          is_typing: boolean
          peer_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          id?: string
          is_typing?: boolean
          peer_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          is_typing?: boolean
          peer_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      award_badge: {
        Args: { _badge_key: string }
        Returns: {
          badge_key: string
          badge_name: string
          description: string
          earned_at: string
          id: string
          meta: Json
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "competitive_badges"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      block_user: { Args: { _other: string }; Returns: undefined }
      change_username: { Args: { _new: string }; Returns: string }
      delete_dm_for_me: { Args: { _id: string }; Returns: undefined }
      delete_friendship: { Args: { _other: string }; Returns: undefined }
      find_user_by_username: {
        Args: { _username: string }
        Returns: {
          avatar_url: string
          display_name: string
          user_id: string
          username: string
        }[]
      }
      get_usernames: {
        Args: { _ids: string[] }
        Returns: {
          avatar_url: string
          display_name: string
          last_seen_at: string
          user_id: string
          username: string
        }[]
      }
      mark_messages_read: { Args: { _other: string }; Returns: undefined }
      ping_last_seen: { Args: never; Returns: undefined }
      unblock_user: { Args: { _other: string }; Returns: undefined }
      update_avatar_url: { Args: { _url: string }; Returns: undefined }
      update_display_name: { Args: { _new: string }; Returns: undefined }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
