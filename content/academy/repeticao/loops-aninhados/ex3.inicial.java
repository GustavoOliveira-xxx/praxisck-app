import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int lado = sc.nextInt();
        for (int l = 1; l <= lado; l++) {
            for (int c = 1; c <= lado; c++) {
                System.out.print("*");
            }
            System.out.println();
        }
    }
}
