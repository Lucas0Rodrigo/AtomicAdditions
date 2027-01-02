package com.lucas.atomicadditions.multiblock;

import java.util.Collections;
import java.util.List;
import java.util.Set;

import mekanism.api.Action;
import mekanism.api.AutomationType;
import mekanism.api.IContentsListener;
import mekanism.api.chemical.gas.Gas;
import mekanism.api.chemical.gas.GasStack;
import mekanism.api.chemical.gas.IGasTank;
import mekanism.common.capabilities.energy.MachineEnergyContainer;
import mekanism.common.capabilities.holder.chemical.IChemicalTankHolder;
import mekanism.common.capabilities.holder.energy.EnergyContainerHelper;
import mekanism.common.capabilities.holder.energy.IEnergyContainerHolder;
import mekanism.common.lib.multiblock.IValveHandler.ValveData;
import mekanism.common.lib.multiblock.IMultiblockEjector;
import mekanism.common.tile.base.SubstanceType;
import mekanism.common.util.ChemicalUtil;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.block.state.BlockState;
import org.jetbrains.annotations.NotNull;

public class AtomicPortBlockEntity
        extends AtomicCasingBlockEntity
        implements IMultiblockEjector {

    private MachineEnergyContainer<AtomicPortBlockEntity> energyContainer;

    private Set<Direction> outputDirections =
            Collections.emptySet();

    public AtomicPortBlockEntity(
            BlockPos pos,
            BlockState state
    ) {
        super(
                new AtomicBlockProvider(state.getBlock()),
                pos,
                state
        );

        delaySupplier = NO_DELAY;
    }

    @Override
    protected IEnergyContainerHolder getInitialEnergyContainers(
            IContentsListener listener
    ) {
        EnergyContainerHelper builder =
                EnergyContainerHelper.forSide(
                        this::getDirection
                );

        if (getBlockState().getValue(
                AtomicPortBlock.MODE
        ) == PortMode.INPUT) {

            builder.addContainer(
                    energyContainer =
                            MachineEnergyContainer.input(
                                    this,
                                    listener
                            )
            );

        } else {
            energyContainer = null;
        }

        return builder.build();
    }

    @Override
    @NotNull
    public IChemicalTankHolder<Gas, GasStack, IGasTank> getInitialGasTanks(
            IContentsListener listener
    ) {
        return side -> {
            AtomicMultiblockData mb =
                    getMultiblock();

            if (getBlockState().getValue(
                    AtomicPortBlock.MODE
            ) == PortMode.OUTPUT) {

                return Collections.singletonList(
                        mb.outputTank
                );
            }

            return List.of(
                    mb.inputTank1,
                    mb.inputTank2
            );
        };
    }

    @Override
    public boolean persists(
            SubstanceType type
    ) {
        if (type == SubstanceType.GAS) {
            return false;
        }

        return super.persists(type);
    }

    /** Janela (em ticks) em que a Porta conta como "recebendo energia". */
    private static final long ENERGIZED_WINDOW_TICKS = 20L;

    private long lastEnergyGameTime = Long.MIN_VALUE / 2;

    /** A energia armazenada também mantém a bobina ligada quando o AMR está cheio. */
    public boolean isEnergized(long gameTime) {
        return isInputMode() && energyContainer != null
                && (!energyContainer.getEnergy().isZero()
                || (gameTime >= lastEnergyGameTime
                && gameTime - lastEnergyGameTime <= ENERGIZED_WINDOW_TICKS));
    }

    @Override
    protected boolean onUpdateServer(
            AtomicMultiblockData multiblock
    ) {
        boolean needsPacket =
                super.onUpdateServer(multiblock);

        if (!multiblock.isFormed()) {
            return needsPacket;
        }

        if (isOutputMode()) {
            ChemicalUtil.emit(
                    outputDirections,
                    multiblock.outputTank,
                    this
            );
        }

        if (isInputMode()
                && energyContainer != null
                && hasAttachedCoil()
                && !energyContainer.isEmpty()) {

            var energy =
                    energyContainer.getEnergy();

            if (!energy.isZero()) {

                // Retira apenas o que cabe no buffer compartilhado.
                var available = energy.copy().min(AtomicMultiblockData.maxEnergyPerFace())
                        .min(multiblock.energyContainer.getNeeded());
                if (available.isZero()) {
                    return needsPacket;
                }
                var extracted =
                        energyContainer.extract(
                                available,
                                Action.EXECUTE,
                                AutomationType.INTERNAL
                        );

                if (!extracted.isZero()) {

                    if (getLevel() != null) {
                        lastEnergyGameTime =
                                getLevel().getGameTime();
                    }

                    multiblock.energyContainer.insert(
                            extracted,
                            Action.EXECUTE,
                            AutomationType.EXTERNAL
                    );

                    needsPacket = true;
                }
            }
        }

        return needsPacket;
    }

    private boolean hasAttachedCoil() {
        for (ValveData valve :
                getMultiblock().valves) {

            if (!valve.location.equals(
                    worldPosition
            )) {
                continue;
            }

            BlockPos coilPos =
                    valve.location.relative(
                            valve.side.getOpposite()
                    );

            return getMultiblock()
                    .coils
                    .contains(coilPos);
        }

        return false;
    }

    private boolean isInputMode() {
        return getBlockState().getValue(
                AtomicPortBlock.MODE
        ) == PortMode.INPUT;
    }

    private boolean isOutputMode() {
        return getBlockState().getValue(
                AtomicPortBlock.MODE
        ) == PortMode.OUTPUT;
    }

    @Override
    public void setEjectSides(
            Set<Direction> sides
    ) {
        outputDirections = sides;
    }

    @Override
    public InteractionResult onSneakRightClick(
            Player player
    ) {
        if (!isRemote()) {

            BlockState state =
                    getBlockState();

            PortMode oldMode =
                    state.getValue(
                            AtomicPortBlock.MODE
                    );

            PortMode newMode =
                    oldMode == PortMode.INPUT
                            ? PortMode.OUTPUT
                            : PortMode.INPUT;

            level.setBlockAndUpdate(
                    worldPosition,
                    state.setValue(
                            AtomicPortBlock.MODE,
                            newMode
                    )
            );

            invalidateCachedCapabilities();

            boolean input =
                    newMode == PortMode.INPUT;

            Component message =
                    Component.translatable(
                            "message.atomicadditions.port_changed"
                    ).append(
                            Component.translatable(
                                    input
                                            ? "message.atomicadditions.port_input"
                                            : "message.atomicadditions.port_output"
                            ).withStyle(
                                    input
                                            ? ChatFormatting.GREEN
                                            : ChatFormatting.RED
                            )
                    );

            player.displayClientMessage(
                    message,
                    true
            );
        }

        return InteractionResult.SUCCESS;
    }
}
