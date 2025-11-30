import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { readdir, stat, writeFile, mkdir } from "fs/promises"
import { join, extname } from "path"
import { existsSync } from "fs"

const SOUNDS_BASE = "/usr/local/freeswitch/share/freeswitch/sounds"
const CUSTOM_SOUNDS = join(SOUNDS_BASE, "custom")

interface SoundFile {
  name: string
  path: string
  category: string
  size: number
  modified: string
  isCustom: boolean
}

interface SoundCategory {
  name: string
  path: string
  files: SoundFile[]
  subcategories?: SoundCategory[]
}

async function scanDirectory(dirPath: string, basePath: string = "", category: string = ""): Promise<SoundFile[]> {
  const files: SoundFile[] = []
  
  try {
    const entries = await readdir(dirPath, { withFileTypes: true })
    
    for (const entry of entries) {
      const fullPath = join(dirPath, entry.name)
      const relativePath = basePath ? `${basePath}/${entry.name}` : entry.name
      
      if (entry.isDirectory()) {
        // Recursively scan subdirectories
        const subFiles = await scanDirectory(fullPath, relativePath, category || entry.name)
        files.push(...subFiles)
      } else if (entry.isFile()) {
        const ext = extname(entry.name).toLowerCase()
        if ([".wav", ".mp3", ".ogg", ".gsm"].includes(ext)) {
          const stats = await stat(fullPath)
          files.push({
            name: entry.name,
            path: relativePath,
            category: category || "root",
            size: stats.size,
            modified: stats.mtime.toISOString(),
            isCustom: fullPath.includes("/custom/"),
          })
        }
      }
    }
  } catch (error) {
    console.error(`Error scanning directory ${dirPath}:`, error)
  }
  
  return files
}

async function getCategories(dirPath: string): Promise<string[]> {
  const categories: string[] = []
  
  try {
    const entries = await readdir(dirPath, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.isDirectory()) {
        categories.push(entry.name)
      }
    }
  } catch (error) {
    console.error(`Error getting categories:`, error)
  }
  
  return categories
}

export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(req.url)
    const category = searchParams.get("category")
    const listCategories = searchParams.get("categories") === "true"

    if (listCategories) {
      // Get main categories
      const systemCategories = await getCategories(join(SOUNDS_BASE, "en/us/callie"))
      return NextResponse.json({
        categories: ["custom", ...systemCategories],
      })
    }

    let sounds: SoundFile[] = []

    if (category === "custom") {
      // Scan custom sounds
      if (existsSync(CUSTOM_SOUNDS)) {
        sounds = await scanDirectory(CUSTOM_SOUNDS, "custom", "custom")
      }
    } else if (category) {
      // Scan specific category
      const categoryPath = join(SOUNDS_BASE, "en/us/callie", category)
      if (existsSync(categoryPath)) {
        sounds = await scanDirectory(categoryPath, `en/us/callie/${category}`, category)
      }
    } else {
      // Scan all sounds
      const callieDir = join(SOUNDS_BASE, "en/us/callie")
      if (existsSync(callieDir)) {
        sounds = await scanDirectory(callieDir, "en/us/callie", "")
      }
      if (existsSync(CUSTOM_SOUNDS)) {
        const customSounds = await scanDirectory(CUSTOM_SOUNDS, "custom", "custom")
        sounds = [...sounds, ...customSounds]
      }
    }

    // Group by category
    const grouped: Record<string, SoundFile[]> = {}
    for (const sound of sounds) {
      if (!grouped[sound.category]) {
        grouped[sound.category] = []
      }
      grouped[sound.category].push(sound)
    }

    return NextResponse.json({
      sounds,
      grouped,
      total: sounds.length,
    })
  } catch (error) {
    console.error("Error listing sounds:", error)
    return NextResponse.json({ error: "Failed to list sounds" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session || session.user.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const formData = await req.formData()
    const file = formData.get("file") as File
    const category = formData.get("category") as string || "custom"
    const filename = formData.get("filename") as string

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    // Validate file type
    const ext = extname(file.name).toLowerCase()
    if (![".wav", ".mp3", ".ogg"].includes(ext)) {
      return NextResponse.json({ error: "Invalid file type. Allowed: wav, mp3, ogg" }, { status: 400 })
    }

    // Create custom directory if needed
    const targetDir = join(CUSTOM_SOUNDS, category === "custom" ? "" : category)
    if (!existsSync(targetDir)) {
      await mkdir(targetDir, { recursive: true })
    }

    // Save file
    const finalName = filename || file.name
    const targetPath = join(targetDir, finalName)
    const buffer = Buffer.from(await file.arrayBuffer())
    await writeFile(targetPath, buffer)

    // Fix permissions
    const { exec } = await import("child_process")
    const { promisify } = await import("util")
    const execAsync = promisify(exec)
    await execAsync(`sudo chown freeswitch:freeswitch "${targetPath}"`)

    return NextResponse.json({
      success: true,
      path: `custom/${category === "custom" ? "" : category + "/"}${finalName}`,
      filename: finalName,
    })
  } catch (error) {
    console.error("Error uploading sound:", error)
    return NextResponse.json({ error: "Failed to upload sound" }, { status: 500 })
  }
}

