package com.lucas.atomicadditions.integrations.jei;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import com.lucas.atomicadditions.recipes.AtomicAMRRecipe;
import com.lucas.atomicadditions.recipes.AtomicActivatedCrystalRecipe;
import com.lucas.atomicadditions.recipes.AtomicRecipeSerializers;
import mekanism.api.recipes.PressurizedReactionRecipe;
import mezz.jei.api.gui.IRecipeLayoutDrawable;
import mezz.jei.api.recipe.RecipeType;
import mezz.jei.api.runtime.IJeiRuntime;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.world.item.crafting.Recipe;

/** Displays the same category and slots that JEI uses for a manual entry. */
public final class ManualJeiRenderer {
    private static IJeiRuntime runtime;
    private static final Map<String, Optional<IRecipeLayoutDrawable<?>>> layouts = new HashMap<>();

    private ManualJeiRenderer() {}

    public static void setRuntime(IJeiRuntime value) {
        runtime = value;
        layouts.clear();
    }

    public static void clear() {
        runtime = null;
        layouts.clear();
    }

    public static boolean draw(String key, GuiGraphics graphics, int x, int y, int mouseX, int mouseY) {
        if (runtime == null) return false;
        var layout = layouts.computeIfAbsent(key, ManualJeiRenderer::find);
        if (layout.isEmpty()) return false;
        var drawable = layout.get();
        var rect = drawable.getRect();
        float scale = Math.min(1F, Math.min(94F / Math.max(1, rect.getWidth()), 112F / Math.max(1, rect.getHeight())));
        float left = x + (100 - rect.getWidth() * scale) / 2F;
        float top = y + 28;
        int mx = (int) ((mouseX - left) / scale);
        int my = (int) ((mouseY - top) / scale);
        drawable.setPosition(0, 0);
        drawable.tick();
        graphics.pose().pushPose();
        try {
            graphics.pose().translate(left, top, 0);
            graphics.pose().scale(scale, scale, 1);
            drawable.drawRecipe(graphics, mx, my);
        } finally {
            graphics.pose().popPose();
        }
        return true;
    }

    private static Optional<IRecipeLayoutDrawable<?>> find(String key) {
        if (runtime == null) return Optional.empty();
        return runtime.getJeiHelpers().getAllRecipeTypes()
                .filter(type -> {
                    Class<?> cls = type.getRecipeClass();
                    return key.startsWith("prc/") && PressurizedReactionRecipe.class.isAssignableFrom(cls)
                            || key.startsWith("amr/") && cls == AtomicAMRRecipe.class
                            || key.equals("activation") && cls == AtomicActivatedCrystalRecipe.class;
                })
                .map(type -> findInType(type, key))
                .flatMap(Optional::stream)
                .findFirst();
    }

    private static <T> Optional<IRecipeLayoutDrawable<?>> findInType(RecipeType<T> type, String key) {
        var manager = runtime.getRecipeManager();
        return manager.createRecipeLookup(type).get().filter(recipe -> {
            if (key.startsWith("prc/") && recipe instanceof Recipe<?> r) {
                return key.equals("prc/" + r.getId());
            }
            if (key.startsWith("amr/") && recipe instanceof AtomicAMRRecipe r) {
                return key.equals("amr/" + r.getOutput().getRegistryName());
            }
            return key.equals("activation") && recipe instanceof AtomicActivatedCrystalRecipe r
                    && r.getOperation() == AtomicRecipeSerializers.Operation.ACTIVATE;
        }).findFirst().flatMap(recipe -> manager.createRecipeLayoutDrawable(
                manager.getRecipeCategory(type), recipe,
                runtime.getJeiHelpers().getFocusFactory().getEmptyFocusGroup()))
                .map(layout -> (IRecipeLayoutDrawable<?>) layout);
    }
}
