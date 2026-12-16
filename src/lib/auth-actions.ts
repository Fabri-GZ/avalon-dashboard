"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../app/utils/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

const supabaseAdmin = createAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function login(formData: FormData) {
  const supabase = await createClient();

  const credentials = {
    email: formData.get("email") as string,
    password: formData.get("password") as string,
  };

  const { error } = await supabase.auth.signInWithPassword(credentials);

  if (error) redirect(`/error?message=${encodeURIComponent(error.message)}`);

  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    const { data: profile, error: profileError } = await supabase
      .from("user_profiles")
      .select(`client_id, role`)
      .eq("id", user.id)
      .single();

    if (profileError?.code === "PGRST116") {
      await supabaseAdmin.from("user_profiles").insert({
        id: user.id,
        full_name: user.user_metadata?.full_name ?? user.email,
        email: user.email,
        role: "client_user",
      });
      revalidatePath("/", "layout");
      redirect("/onboarding");
    }

    if (profileError) {
      revalidatePath("/", "layout");
      redirect("/onboarding");
    }

    const isClientUser = profile?.role === "client_user";

    if (isClientUser && !profile?.client_id) {
      revalidatePath("/", "layout");
      redirect("/onboarding");
    }

    if (isClientUser && profile?.client_id) {
      const { data: client, error: clientError } = await supabase
        .from('clients')
        .select('onboarding_completed')
        .eq('id', profile.client_id)
        .single();

      if (clientError || !client?.onboarding_completed) {
        revalidatePath("/", "layout");
        redirect("/onboarding");
      }
    }
  }
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function completeOnboarding(formData: FormData) {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Onboarding is only for client_user. It writes the role below, so any other
  // user would lose theirs. The page is reachable by URL.
  const { data: currentProfile, error: currentProfileError } = await supabase
    .from("user_profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (currentProfileError) throw currentProfileError;
  if (currentProfile && currentProfile.role !== "client_user") redirect("/dashboard");

  const companyName = formData.get("companyName") as string;
  const phone = formData.get("phone") as string;
  const industry = formData.get("industry") as string;
  let services: any[] = [];
  try {
    const raw = formData.get("services");
    services = raw ? JSON.parse(raw as string) : [];
  } catch (err) {
    console.error("Error parsing services:", err);
    services = [];
  }

  const logoFile = formData.get("logo") as File | null;

  let logoUrl: string | null = null;

  if (logoFile) {
    const fileExt = logoFile.name.split(".").pop();
    const fileName = `${user.id}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabaseAdmin
      .storage
      .from("company-logos")
      .upload(fileName, logoFile, {
        contentType: logoFile.type,
        upsert: true,
      });

    if (uploadError) {
      console.error("Error uploading logo:", uploadError);
      throw uploadError;
    }

    const { data: publicUrlData } = supabaseAdmin
      .storage
      .from("company-logos")
      .getPublicUrl(fileName);

    logoUrl = publicUrlData.publicUrl;
  }

  const { data: client, error: clientError } = await supabaseAdmin
    .from("clients")
    .upsert({
      id: user.id,
      company_name: companyName,
      industry: industry,
      logo_url: logoUrl,
      services_contracted: services,
      onboarding_completed: true,
    })
    .select()
    .single();

  if (clientError) {
    console.error("Error creating client:", clientError);
    throw clientError;
  }

  const { error: profileError } = await supabaseAdmin
    .from("user_profiles")
    .upsert({
      id: user.id,
      client_id: client.id,
      phone: phone,
      email: user.email,
      avatar_url: logoUrl,
      role: "client_user",
    });

  if (profileError) {
    console.error("Error updating profile:", profileError);
    throw profileError;
  }

  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  if (webhookUrl) {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: client.id,
        company_name: companyName,
        services,
        user_id: user.id,
      }),
    });
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function signup(formData: FormData) {
  const supabase = await createClient();

  const payload = {
    email: formData.get("email") as string,
    password: formData.get("password") as string,
    options: {
      data: {
        full_name: formData.get("name") as string,
        email: formData.get("email") as string,
      },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_BASE_URL}/auth/confirm`,
    },
  };

  const { data, error } = await supabase.auth.signUp(payload);

  if (!error && data.user) {
    await supabaseAdmin
      .from("user_profiles")
      .insert({
        id: data.user.id,
        full_name: formData.get("name"),
        email: formData.get("email"),
        role: "client_user",
      });
  }
}

export async function signout() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.log(error);
    redirect("/error");
  }

  redirect("/login");
}

export async function signInWithGoogle() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${process.env.NEXT_PUBLIC_BASE_URL}/auth/callback`,
      queryParams: {
        access_type: "offline",
        prompt: "consent",
      },
    },
  });

  if (error) {
    console.log(error);
    redirect("/error");
  }

  if (data.url) {
    redirect(data.url);
  }
}

export async function resetPassword(formData: FormData) {
  const supabase = await createClient();
  const email = formData.get("email") as string;

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_BASE_URL}/auth/confirm?next=/auth/reset-password`,
  });

  if (error) {
    console.error("Reset password error:", error);
    throw error;
  }

  return { success: true };
}

export async function updatePassword(formData: FormData) {
  const supabase = await createClient();
  const newPassword = formData.get("password") as string;

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    console.error("Update password error:", error);
    throw error;
  }

  return { success: true };
}

